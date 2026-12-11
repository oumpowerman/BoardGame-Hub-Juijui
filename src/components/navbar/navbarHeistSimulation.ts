import * as THREE from 'three';
import { dampAlpha, smoothBounce } from '../../utils/three3d/rendererCore';
import {
  NavbarCheeseRig,
  NavbarDropperRig,
  NavbarMouseRig,
} from './navbarHeistModels';
import type { NavbarContactSnapshot } from './navbarDomPhysics';

export type NavbarHoveredZone = 'brand' | 'profile' | null;

export interface NavbarAnchorTelemetry {
  barWidth: number;
  barHeight: number;
  brandLeftPx: number;
  brandRightPx: number;
  brandLetterCentersPx: number[];
  profileLeftPx: number;
  profileCenterPx: number;
  hoveredZone: NavbarHoveredZone;
  isMenuOpen: boolean;
}

type MousePhase =
  | 'OFFSCREEN_WAIT'
  | 'RUNNING_TO_CHEESE'
  | 'SCOOPING_IN_STRIDE'
  | 'SPRINTING_OFFSCREEN'
  | 'STARTLED_FUMBLED';

type DropperPhase = 'IDLE' | 'LOWERING' | 'RELEASING' | 'RETRACTING';
type TargetZone = 'brand' | 'profile';

export const FRUSTUM_HEIGHT = 2.4;
export const CAMERA_Y = 1.05;
export const CAMERA_TARGET_Y = 0.55;
export const FLOOR_Y = -0.58;

const OFFSCREEN_MARGIN = 1.4;
const PRE_ENTRY_WAIT_SEC = 0.46;

const _tmpWorldPos = new THREE.Vector3();

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function easeOutCubic(t: number): number {
  const p = clamp(t, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeInOutQuad(t: number): number {
  const p = clamp(t, 0, 1);
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}

export interface NavbarHeistSimulation {
  step: (
    dt: number,
    telemetry: NavbarAnchorTelemetry,
    reducedMotion: boolean
  ) => NavbarContactSnapshot;
  tryInteractAtClientPoint: (
    clientX: number,
    clientY: number,
    barRect: DOMRect,
    telemetry: NavbarAnchorTelemetry,
    reducedMotion: boolean
  ) => boolean;
}

export function createNavbarHeistSimulation(params: {
  scene: THREE.Scene;
  mouseRig: NavbarMouseRig;
  cheeseRig: NavbarCheeseRig;
  dropperRig: NavbarDropperRig;
  initialTelemetry: NavbarAnchorTelemetry;
}): NavbarHeistSimulation {
  const { scene, mouseRig, cheeseRig, dropperRig } = params;

  const getHalfWorldW = (telemetry: NavbarAnchorTelemetry): number => {
    const w = Math.max(telemetry.barWidth, 160);
    const h = Math.max(telemetry.barHeight, 36);
    return FRUSTUM_HEIGHT * (w / h) * 0.5;
  };

  const pxToWorldX = (
    px: number,
    telemetry: NavbarAnchorTelemetry
  ): number => {
    const w = Math.max(telemetry.barWidth, 160);
    const halfW = getHalfWorldW(telemetry);
    return ((px / w) * 2 - 1) * halfW;
  };

  const worldXToPx = (
    wx: number,
    telemetry: NavbarAnchorTelemetry
  ): number => {
    const w = Math.max(telemetry.barWidth, 160);
    const halfW = Math.max(getHalfWorldW(telemetry), 0.001);
    return ((wx / halfW + 1) * 0.5) * w;
  };

  let brandLetterCycleIdx = 0;

  const pickBrandDropPx = (telemetry: NavbarAnchorTelemetry): number => {
    const centers = telemetry.brandLetterCentersPx;
    if (centers.length >= 4) {
      const candidates = [
        Math.min(centers.length - 1, Math.max(1, centers.length - 2)), // "ฮั"
        Math.min(
          centers.length - 1,
          Math.max(1, Math.floor(centers.length * 0.58))
        ), // "g"/"a"
        Math.min(centers.length - 1, Math.max(1, centers.length - 1)), // "บ"
        Math.min(
          centers.length - 1,
          Math.max(1, Math.floor(centers.length * 0.42))
        ), // "d"/"g"
      ];
      return centers[candidates[brandLetterCycleIdx % candidates.length]];
    }
    return clamp(
      (telemetry.brandLeftPx + telemetry.brandRightPx) * 0.68,
      62,
      telemetry.barWidth * 0.42
    );
  };

  const computeBounds = (telemetry: NavbarAnchorTelemetry) => {
    const w = Math.max(telemetry.barWidth, 160);
    const isNarrow = w < 640;
    const halfW = getHalfWorldW(telemetry);

    const brandDropPx = pickBrandDropPx(telemetry);
    const profileDropPx = clamp(
      telemetry.profileLeftPx + 2,
      w * 0.55,
      w - (isNarrow ? 34 : 52)
    );

    return {
      halfW,
      offscreenLeftX: -halfW - OFFSCREEN_MARGIN,
      offscreenRightX: halfW + OFFSCREEN_MARGIN,
      brandDropX: pxToWorldX(brandDropPx, telemetry),
      profileDropX: pxToWorldX(profileDropPx, telemetry),
      isNarrow,
    };
  };

  // Continuous Left -> Right off-screen wraparound state
  let mousePhase: MousePhase = 'OFFSCREEN_WAIT';
  let targetZone: TargetZone = 'brand';
  let phaseElapsed = 0;

  let mouseX = 0;
  let prevMousePx = 0;
  let mouseY = FLOOR_Y;
  let mouseYaw = Math.PI * 0.42;
  let mouseTargetYaw = Math.PI * 0.42;
  let mouseScale = 0.74;
  let walkCycle = 0;

  // Active cheese state
  let cheeseReadyOnGround = false;
  let cheeseCarried = false;
  let cheeseWorldX = 0;
  let cheeseWorldY = FLOOR_Y;
  let cheeseDropVy = 0;
  let cheeseFumbleTargetX = 0;
  let cheeseWobbleImpulse = 0;

  // Parallel dropper state (pre-drops cheese while mouse wraps off-screen)
  let dropperPhase: DropperPhase = 'IDLE';
  let dropperElapsed = 0;
  let dropperTargetX = 0;
  let dropperTargetZone: TargetZone = 'brand';

  // Tap-to-tease physics state
  let startleVy = 0;
  let startleYOffset = 0;
  let startleSpin = 0;
  let startleCooldown = 0;
  let hasteMultiplier = 1;

  // Pre-allocated contact snapshot (zero per-frame GC)
  const contactSnapshot: NavbarContactSnapshot = {
    mouseVisible: false,
    mousePx: 0,
    mouseVxPx: 0,
    mouseAirY: 0,
    cheeseVisible: false,
    cheeseOnGround: false,
    cheesePx: 0,
    cheeseAirY: 0,
    cheeseLanded: false,
    cheeseTugged: false,
    cheeseBounced: false,
  };

  const attachCheeseToCarryMount = () => {
    if (cheeseRig.root.parent !== mouseRig.carryMount) {
      mouseRig.carryMount.add(cheeseRig.root);
    }
    cheeseRig.root.position.set(0, 0, 0);
    cheeseRig.root.rotation.set(0.08, 0.35, 0);
    cheeseRig.contactShadow.visible = false;
    cheeseCarried = true;
    cheeseReadyOnGround = false;
  };

  const attachCheeseToScene = (wx: number, wy: number) => {
    if (cheeseRig.root.parent !== scene) {
      scene.add(cheeseRig.root);
    }
    cheeseWorldX = wx;
    cheeseWorldY = wy;
    cheeseRig.root.position.set(wx, wy, 0.06);
    cheeseRig.root.rotation.set(
      0,
      dropperTargetZone === 'profile' ? -0.45 : 0.45,
      0
    );
    cheeseRig.contactShadow.visible = true;
    cheeseCarried = false;
    cheeseReadyOnGround = true;
  };

  const attachCheeseToDropper = () => {
    if (cheeseRig.root.parent !== dropperRig.cheeseMount) {
      dropperRig.cheeseMount.add(cheeseRig.root);
    }
    cheeseRig.root.position.set(0, 0, 0);
    cheeseRig.root.rotation.set(
      0,
      dropperTargetZone === 'profile' ? -0.45 : 0.45,
      0
    );
    cheeseRig.contactShadow.visible = false;
    cheeseCarried = false;
    cheeseReadyOnGround = false;
  };

  const beginNextOffscreenLap = (
    nextZone: TargetZone,
    telemetry: NavbarAnchorTelemetry
  ) => {
    targetZone = nextZone;
    if (nextZone === 'brand') {
      brandLetterCycleIdx += 1;
    }

    const bounds = computeBounds(telemetry);
    dropperTargetZone = nextZone;
    dropperTargetX =
      nextZone === 'profile' ? bounds.profileDropX : bounds.brandDropX;

    // Position mouse cleanly off-screen beyond the left edge, empty-handed and ready to walk in
    mouseX = bounds.offscreenLeftX;
    prevMousePx = worldXToPx(mouseX, telemetry);
    mouseY = FLOOR_Y;
    mouseYaw = Math.PI * 0.42;
    mouseTargetYaw = Math.PI * 0.42;
    mouseRig.figurine.leftPaw.position.set(-0.27, 0.46, 0.27);
    mouseRig.figurine.rightPaw.position.set(0.27, 0.46, 0.27);
    mouseRig.figurine.headGroup.rotation.set(0, 0, 0);

    hasteMultiplier = 1;
    startleYOffset = 0;
    startleVy = 0;
    startleSpin = 0;
    mousePhase = 'OFFSCREEN_WAIT';
    phaseElapsed = 0;

    // Launch serving claw immediately so cheese lands on the letter/profile rim before mouse enters!
    dropperPhase = 'LOWERING';
    dropperElapsed = 0;
    dropperRig.root.visible = true;
    dropperRig.root.position.set(dropperTargetX, FLOOR_Y + 2.45, 0.06);
    attachCheeseToDropper();
  };

  // Start lap 1 targeting a Boardgame ฮับ letter, then seamlessly alternate with Profile rim
  beginNextOffscreenLap('brand', params.initialTelemetry);

  const stepDropper = (dt: number) => {
    if (dropperPhase === 'IDLE') {
      dropperRig.root.visible = false;
      return;
    }

    dropperElapsed += dt;
    dropperRig.root.visible = true;

    if (dropperPhase === 'LOWERING') {
      const p = easeOutCubic(dropperElapsed / 0.44);
      dropperRig.root.position.set(
        dropperTargetX,
        THREE.MathUtils.lerp(FLOOR_Y + 2.45, FLOOR_Y + 0.22, p),
        0.06
      );
      dropperRig.leftArm.rotation.z = -0.08;
      dropperRig.rightArm.rotation.z = 0.08;

      if (dropperElapsed >= 0.44) {
        attachCheeseToScene(dropperTargetX, FLOOR_Y);
        contactSnapshot.cheeseLanded = true;
        dropperPhase = 'RELEASING';
        dropperElapsed = 0;
      }
    } else if (dropperPhase === 'RELEASING') {
      const p = easeOutCubic(dropperElapsed / 0.2);
      dropperRig.root.position.set(
        dropperTargetX,
        FLOOR_Y + 0.22 + p * 0.1,
        0.06
      );
      dropperRig.leftArm.rotation.z = THREE.MathUtils.lerp(-0.08, -0.46, p);
      dropperRig.rightArm.rotation.z = THREE.MathUtils.lerp(0.08, 0.46, p);

      if (dropperElapsed >= 0.2) {
        dropperPhase = 'RETRACTING';
        dropperElapsed = 0;
      }
    } else if (dropperPhase === 'RETRACTING') {
      const p = easeInOutQuad(dropperElapsed / 0.36);
      dropperRig.root.position.set(
        dropperTargetX,
        THREE.MathUtils.lerp(FLOOR_Y + 0.32, FLOOR_Y + 2.7, p),
        0.06
      );
      dropperRig.leftArm.rotation.z = -0.46;
      dropperRig.rightArm.rotation.z = 0.46;

      if (dropperElapsed >= 0.36) {
        dropperRig.root.visible = false;
        dropperPhase = 'IDLE';
        dropperElapsed = 0;
      }
    }
  };

  const step = (
    dt: number,
    telemetry: NavbarAnchorTelemetry,
    reducedMotion: boolean
  ): NavbarContactSnapshot => {
    contactSnapshot.cheeseLanded = false;
    contactSnapshot.cheeseTugged = false;
    contactSnapshot.cheeseBounced = false;

    const bounds = computeBounds(telemetry);
    const { halfW, offscreenLeftX, offscreenRightX, isNarrow } = bounds;
    const targetScale = isNarrow ? 0.66 : 0.78;
    mouseScale = THREE.MathUtils.lerp(
      mouseScale,
      targetScale,
      dampAlpha(12, dt)
    );

    phaseElapsed += dt;
    startleCooldown = Math.max(0, startleCooldown - dt);
    cheeseWobbleImpulse = Math.max(0, cheeseWobbleImpulse - dt * 2.4);

    if (reducedMotion) {
      dropperRig.root.visible = false;
      mouseRig.root.visible = true;
      mouseX = bounds.brandDropX + 0.62;
      mouseY = FLOOR_Y;
      mouseYaw = -0.48;
      attachCheeseToScene(bounds.brandDropX, FLOOR_Y);
      mouseRig.figurine.leftPaw.position.set(-0.27, 0.46, 0.27);
      mouseRig.figurine.rightPaw.position.set(0.27, 0.46, 0.27);
      mouseRig.figurine.headGroup.rotation.set(0, 0.2, 0);
      mouseRig.root.position.set(mouseX, mouseY, 0.06);
      mouseRig.root.rotation.y = mouseYaw;
      mouseRig.root.scale.setScalar(mouseScale);

      contactSnapshot.mouseVisible = false;
      contactSnapshot.cheeseVisible = false;
      contactSnapshot.cheeseOnGround = false;
      return contactSnapshot;
    }

    // Advance serving claw in parallel
    stepDropper(dt);

    // Calibrated viewport-relative speeds so every lap feels crisp on mobile and desktop
    const visibleSpan = Math.max(halfW * 2, 3.6);
    const trotSpeed = clamp(visibleSpan * 0.28, 1.85, 4.3) * hasteMultiplier;
    const sprintSpeed = clamp(visibleSpan * 0.39, 2.55, 5.8);

    mouseRig.root.visible = true;

    switch (mousePhase) {
      case 'OFFSCREEN_WAIT': {
        mouseX = offscreenLeftX;
        mouseY = FLOOR_Y;
        mouseTargetYaw = Math.PI * 0.42;

        // Enter smoothly from beyond left edge as soon as cheese touches down!
        if (phaseElapsed >= PRE_ENTRY_WAIT_SEC || cheeseReadyOnGround) {
          mousePhase = 'RUNNING_TO_CHEESE';
          phaseElapsed = 0;
        }
        break;
      }

      case 'RUNNING_TO_CHEESE': {
        const targetCheeseX = cheeseReadyOnGround
          ? cheeseWorldX
          : dropperTargetX;
        const dxToCheese = targetCheeseX - mouseX;
        const approachDir = Math.abs(dxToCheese) > 0.05 ? Math.sign(dxToCheese) : 1;
        const stopX = targetCheeseX - approachDir * 0.34;
        const dx = stopX - mouseX;
        const dist = Math.abs(dx);

        mouseTargetYaw = approachDir > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;

        const stepDist = trotSpeed * dt;
        if (dist <= stepDist) {
          mouseX = stopX;
        } else {
          mouseX += Math.sign(dx) * stepDist;
        }

        walkCycle += dt * (hasteMultiplier > 1.05 ? 18.5 : 12.6);
        mouseY = FLOOR_Y + smoothBounce(walkCycle) * 0.095;
        mouseRig.figurine.headGroup.rotation.set(
          0.08 + Math.sin(walkCycle * 2) * 0.04,
          Math.sin(walkCycle) * 0.06,
          Math.sin(walkCycle) * 0.06
        );
        mouseRig.figurine.leftPaw.position.set(
          -0.27,
          0.46 + Math.sin(walkCycle) * 0.05,
          0.27 + Math.cos(walkCycle) * 0.06
        );
        mouseRig.figurine.rightPaw.position.set(
          0.27,
          0.46 - Math.sin(walkCycle) * 0.05,
          0.27 - Math.cos(walkCycle) * 0.06
        );

        // Subtle ear perk when hovering Brand or Profile near the mouse
        if (
          (telemetry.hoveredZone === 'brand' && mouseX < 0) ||
          (telemetry.hoveredZone === 'profile' && mouseX > 0)
        ) {
          mouseRig.figurine.leftEar.rotation.x = Math.sin(phaseElapsed * 14) * 0.24;
          mouseRig.figurine.rightEar.rotation.x = Math.cos(phaseElapsed * 14) * 0.24;
        }

        if (dist <= 0.1 && cheeseReadyOnGround) {
          mousePhase = 'SCOOPING_IN_STRIDE';
          phaseElapsed = 0;
          hasteMultiplier = 1;
        }
        break;
      }

      case 'SCOOPING_IN_STRIDE': {
        const duration = 0.28;
        const p = clamp(phaseElapsed / duration, 0, 1);

        // Keep gentle forward glide in stride so there is zero full-stop freeze!
        mouseX += trotSpeed * 0.32 * dt;
        mouseTargetYaw = Math.PI * 0.42;

        if (p < 0.48) {
          const liftT = easeOutCubic(p / 0.48);
          mouseY = FLOOR_Y + Math.sin(liftT * Math.PI) * 0.09;
          mouseRig.figurine.leftPaw.position.set(
            -0.24,
            THREE.MathUtils.lerp(0.46, 0.96, liftT),
            0.3
          );
          mouseRig.figurine.rightPaw.position.set(
            0.24,
            THREE.MathUtils.lerp(0.46, 0.96, liftT),
            0.3
          );
          mouseRig.figurine.headGroup.rotation.set(0.14 * liftT, 0, 0);
        } else {
          if (!cheeseCarried) {
            attachCheeseToCarryMount();
            contactSnapshot.cheeseTugged = true;
          }
          const settleT = easeOutCubic((p - 0.48) / 0.52);
          mouseY = FLOOR_Y + (1 - settleT) * 0.06;
          mouseRig.figurine.leftPaw.position.set(-0.22, 0.98, 0.25);
          mouseRig.figurine.rightPaw.position.set(0.22, 0.98, 0.25);
          mouseRig.figurine.headGroup.rotation.set(
            THREE.MathUtils.lerp(0.14, -0.06, settleT),
            0,
            0
          );
        }

        if (p >= 1) {
          mousePhase = 'SPRINTING_OFFSCREEN';
          phaseElapsed = 0;
        }
        break;
      }

      case 'SPRINTING_OFFSCREEN': {
        // Sprint continuously straight past the right edge of the navbar!
        mouseX += sprintSpeed * dt;
        mouseTargetYaw = Math.PI * 0.42;

        walkCycle += dt * 18.2;
        mouseY = FLOOR_Y + smoothBounce(walkCycle) * 0.125;
        mouseRig.figurine.leftPaw.position.set(-0.22, 0.98, 0.25);
        mouseRig.figurine.rightPaw.position.set(0.22, 0.98, 0.25);
        mouseRig.figurine.headGroup.rotation.set(
          -0.06,
          Math.sin(walkCycle * 0.5) * 0.08,
          Math.sin(walkCycle) * 0.08
        );
        cheeseRig.root.position.y = Math.abs(Math.sin(walkCycle)) * 0.055;

        // Once completely clear past the right edge, silently wrap off-screen to Left & drop next cheese!
        if (mouseX >= offscreenRightX) {
          const nextZone: TargetZone =
            telemetry.hoveredZone === 'profile'
              ? 'profile'
              : telemetry.hoveredZone === 'brand'
              ? 'brand'
              : targetZone === 'brand'
              ? 'profile'
              : 'brand';
          beginNextOffscreenLap(nextZone, telemetry);
        }
        break;
      }

      case 'STARTLED_FUMBLED': {
        startleVy -= 17.5 * dt;
        startleYOffset += startleVy * dt;
        if (startleYOffset <= 0) {
          startleYOffset = 0;
          startleVy = 0;
        }
        mouseY = FLOOR_Y + startleYOffset;
        startleSpin = Math.max(0, startleSpin - dt * 5.2);

        mouseRig.figurine.headGroup.rotation.set(
          -0.25,
          Math.sin(phaseElapsed * 24) * 0.22,
          Math.sin(phaseElapsed * 18) * 0.12
        );
        mouseRig.figurine.leftEar.rotation.x = 0.35;
        mouseRig.figurine.rightEar.rotation.x = 0.35;
        mouseRig.figurine.leftPaw.position.set(-0.32, 0.72, 0.22);
        mouseRig.figurine.rightPaw.position.set(0.32, 0.72, 0.22);

        if (!cheeseCarried && cheeseRig.root.parent === scene) {
          cheeseWorldX = THREE.MathUtils.lerp(
            cheeseWorldX,
            cheeseFumbleTargetX,
            dampAlpha(8, dt)
          );
          cheeseDropVy -= 15 * dt;
          cheeseWorldY += cheeseDropVy * dt;
          if (cheeseWorldY <= FLOOR_Y) {
            cheeseWorldY = FLOOR_Y;
            if (Math.abs(cheeseDropVy) > 1.4) {
              cheeseDropVy = Math.abs(cheeseDropVy) * 0.45;
              contactSnapshot.cheeseBounced = true;
            } else {
              cheeseDropVy = 0;
            }
          }
          cheeseRig.root.position.set(cheeseWorldX, cheeseWorldY, 0.06);
        }

        if (phaseElapsed >= 0.72) {
          hasteMultiplier = 1.65;
          mousePhase = 'RUNNING_TO_CHEESE';
          phaseElapsed = 0;
        }
        break;
      }
    }

    mouseYaw = THREE.MathUtils.lerp(mouseYaw, mouseTargetYaw, dampAlpha(12, dt));

    if (!cheeseCarried && cheeseRig.root.parent === scene) {
      cheeseRig.root.position.y =
        cheeseWorldY +
        Math.abs(Math.sin(cheeseWobbleImpulse * 9)) * cheeseWobbleImpulse * 0.14;
      cheeseRig.root.rotation.z =
        Math.sin(cheeseWobbleImpulse * 16) * cheeseWobbleImpulse * 0.16;
    }

    mouseRig.root.position.set(mouseX, mouseY, 0.06);
    mouseRig.root.rotation.y = mouseYaw + startleSpin;
    mouseRig.root.scale.setScalar(mouseScale);

    const airHeight = Math.max(0, mouseY - FLOOR_Y);
    mouseRig.contactShadow.position.y = 0.008 - airHeight;
    mouseRig.contactShadow.scale.setScalar(Math.max(0.55, 1 - airHeight * 0.45));
    (mouseRig.contactShadow.material as THREE.MeshBasicMaterial).opacity =
      Math.max(0.22, 0.72 - airHeight * 0.42);

    // Populate live screen-pixel contact snapshot for DOM spring physics
    const currentMousePx = worldXToPx(mouseX, telemetry);
    const rawVxPx = dt > 0.0005 ? (currentMousePx - prevMousePx) / dt : 0;
    // Clamp velocity spike on off-screen wrap reset so DOM springs never receive a wrap impulse
    const mouseVxPx =
      mousePhase === 'OFFSCREEN_WAIT' ? 0 : clamp(rawVxPx, -700, 700);
    prevMousePx = currentMousePx;

    const mouseOnScreen = mouseX > -halfW - 0.6 && mouseX < halfW + 0.6;
    const cheeseInScene = cheeseRig.root.parent === scene;
    const cheeseAir = cheeseInScene ? Math.max(0, cheeseWorldY - FLOOR_Y) : 1;

    contactSnapshot.mouseVisible = mouseOnScreen;
    contactSnapshot.mousePx = currentMousePx;
    contactSnapshot.mouseVxPx = mouseVxPx;
    contactSnapshot.mouseAirY = airHeight;
    contactSnapshot.cheeseVisible = cheeseInScene || cheeseCarried;
    contactSnapshot.cheeseOnGround = cheeseInScene && cheeseAir < 0.14;
    contactSnapshot.cheesePx = worldXToPx(
      cheeseCarried ? mouseX : cheeseWorldX,
      telemetry
    );
    contactSnapshot.cheeseAirY = cheeseAir;

    return contactSnapshot;
  };

  const clientPointToWorld = (
    clientX: number,
    clientY: number,
    barRect: DOMRect,
    telemetry: NavbarAnchorTelemetry
  ): THREE.Vector3 => {
    const nx = ((clientX - barRect.left) / Math.max(barRect.width, 1)) * 2 - 1;
    const ny = -((clientY - barRect.top) / Math.max(barRect.height, 1)) * 2 + 1;
    const halfW = getHalfWorldW(telemetry);
    _tmpWorldPos.set(
      nx * halfW,
      CAMERA_TARGET_Y + ny * (FRUSTUM_HEIGHT * 0.5),
      0
    );
    return _tmpWorldPos;
  };

  const tryInteractAtClientPoint = (
    clientX: number,
    clientY: number,
    barRect: DOMRect,
    telemetry: NavbarAnchorTelemetry,
    reducedMotion: boolean
  ): boolean => {
    if (reducedMotion || telemetry.isMenuOpen) return false;
    if (mousePhase === 'OFFSCREEN_WAIT') return false;

    const p = clientPointToWorld(clientX, clientY, barRect, telemetry);
    const dx = Math.abs(p.x - mouseX);
    const dy = p.y - mouseY;
    if (dx <= 0.92 && dy >= -0.25 && dy <= 1.38) {
      if (startleCooldown <= 0) {
        if (cheeseCarried) {
          const halfW = getHalfWorldW(telemetry);
          cheeseFumbleTargetX = clamp(
            mouseX + (mouseX >= 0 ? -0.9 : 0.9),
            -halfW + 0.65,
            halfW - 0.65
          );
          attachCheeseToScene(mouseX, mouseY + 0.55);
          cheeseDropVy = 3.2;
        }
        startleVy = 4.2;
        startleSpin = Math.PI * 1.4;
        startleCooldown = 0.65;
        mousePhase = 'STARTLED_FUMBLED';
        phaseElapsed = 0;
        return true;
      }
    }

    if (!cheeseCarried && cheeseRig.root.parent === scene) {
      const cdx = Math.abs(p.x - cheeseWorldX);
      const cdy = p.y - cheeseWorldY;
      if (cdx <= 0.72 && cdy >= -0.25 && cdy <= 0.85) {
        cheeseWobbleImpulse = 1;
        hasteMultiplier = Math.max(hasteMultiplier, 1.35);
        return true;
      }
    }

    return false;
  };

  return {
    step,
    tryInteractAtClientPoint,
  };
}
