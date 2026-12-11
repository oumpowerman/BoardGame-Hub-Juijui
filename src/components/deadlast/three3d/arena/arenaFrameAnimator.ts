import * as THREE from 'three';
import { FirestoreRoom } from '../../../../firebase/tableService';
import { dampAlpha } from '../../../../utils/three3d/rendererCore';
import {
  GoldBullion3DHandle,
  HeistVaultTableStageHandle,
  LaserBeam3DHandle,
  PlayerSeat3DHandle,
  ShowdownCard3DHandle,
} from '../deadLast3DModels';
import { DeadLastOrbitState } from '../useDeadLastOrbitGestures';

export interface DeadLastArenaSceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  tableStage: HeistVaultTableStageHandle;
  goldBarsGroup: THREE.Group;
  showdownCardsGroup: THREE.Group;
  seatsGroup: THREE.Group;
  lasersGroup: THREE.Group;
  focusSpot: THREE.PointLight;
  activeGoldBars: GoldBullion3DHandle[];
  activeShowdownCards: ShowdownCard3DHandle[];
  activeSeats: PlayerSeat3DHandle[];
  activeLasers: LaserBeam3DHandle[];
  raycaster: THREE.Raycaster;
  pointerNdc: THREE.Vector2;
}

export interface ArenaFrameTickInput {
  ctx: DeadLastArenaSceneContext | null;
  camera: THREE.PerspectiveCamera;
  orbit: DeadLastOrbitState;
  status: FirestoreRoom['status'];
  inspectedPlayerId: string | null;
  dt: number;
  totalElapsed: number;
  phaseElapsed: number;
  hasFocalTarget: boolean;
  focalWorldTarget: THREE.Vector3;
  currentLookAt: THREE.Vector3;
  targetLookAt: THREE.Vector3;
  focusSpotTargetPos: THREE.Vector3;
}

function updatePhaseLightingAndVaultGear(
  tableStage: HeistVaultTableStageHandle,
  status: FirestoreRoom['status'],
  totalElapsed: number
): void {
  tableStage.vaultGearRing.rotation.y = totalElapsed * 0.22;

  if (status === 'dl_ambush_revenge') {
    tableStage.phaseHaloMat.color.setHex(0xc084fc);
    tableStage.phaseHaloMat.emissive.setHex(0xa855f7);
    tableStage.ambienceAccentLight.color.setHex(0xa855f7);
    tableStage.ambienceAccentLight.intensity =
      1.9 + Math.sin(totalElapsed * 5.0) * 0.35;
  } else if (status === 'dl_vote_reveal') {
    tableStage.phaseHaloMat.color.setHex(0xf43f5e);
    tableStage.phaseHaloMat.emissive.setHex(0xe11d48);
    tableStage.ambienceAccentLight.color.setHex(0xf43f5e);
    tableStage.ambienceAccentLight.intensity = 1.65;
  } else if (status === 'dl_showdown') {
    tableStage.phaseHaloMat.color.setHex(0xfde047);
    tableStage.phaseHaloMat.emissive.setHex(0xf59e0b);
    tableStage.ambienceAccentLight.color.setHex(0xfbbf24);
    tableStage.ambienceAccentLight.intensity = 1.85;
  } else {
    tableStage.phaseHaloMat.color.setHex(0xf59e0b);
    tableStage.phaseHaloMat.emissive.setHex(0xd97706);
    tableStage.ambienceAccentLight.color.setHex(0xf59e0b);
    tableStage.ambienceAccentLight.intensity = 1.35;
  }
}

function animateCenterVaultProps(
  ctx: DeadLastArenaSceneContext,
  totalElapsed: number,
  phaseElapsed: number,
  motionAlpha: number
): void {
  // Central Gold Bullion Bars (staggered flip on reveal + gentle hover)
  ctx.activeGoldBars.forEach((bar, idx) => {
    const targetFlip =
      bar.isRevealed && phaseElapsed >= bar.revealDelay ? 0 : Math.PI;
    bar.ingotPivot.rotation.z = THREE.MathUtils.lerp(
      bar.ingotPivot.rotation.z,
      targetFlip,
      motionAlpha
    );
    bar.root.position.y =
      bar.basePosition.y + Math.sin(totalElapsed * 2.2 + idx * 0.9) * 0.012;
  });

  // Final 2 Showdown Clash Cards
  ctx.activeShowdownCards.forEach((sc, idx) => {
    const targetFlip = phaseElapsed >= sc.revealDelay ? sc.targetFlipZ : Math.PI;
    sc.cardPivot.rotation.z = THREE.MathUtils.lerp(
      sc.cardPivot.rotation.z,
      targetFlip,
      motionAlpha
    );
    sc.root.position.y = 0.34 + Math.sin(totalElapsed * 2.5 + idx * 1.4) * 0.02;
  });
}

function animateSeatsBeatSequence(
  ctx: DeadLastArenaSceneContext,
  inspectedPlayerId: string | null,
  totalElapsed: number,
  phaseElapsed: number,
  motionAlpha: number
): void {
  // Beat 1 & Beat 3: Staggered 3D Vote Card Flips, Target Crosshairs & Seat Recoil
  ctx.activeSeats.forEach((seat) => {
    const isInspected =
      Boolean(inspectedPlayerId) && seat.playerId === inspectedPlayerId;

    // Slide vote card forward when locked or revealed
    seat.cardPivot.position.z = THREE.MathUtils.lerp(
      seat.cardPivot.position.z,
      seat.cardTargetZ,
      motionAlpha
    );

    // Beat 1: Clockwise staggered 3D card flip
    const desiredFlipZ =
      phaseElapsed >= seat.cardFlipDelay ? seat.cardTargetFlipZ : Math.PI;
    seat.cardPivot.rotation.z = THREE.MathUtils.lerp(
      seat.cardPivot.rotation.z,
      desiredFlipZ,
      motionAlpha
    );

    // Beat 3: Target crosshair activation & subtle impact recoil
    const impactActive =
      (seat.isTopTarget || seat.isAmbushSurvivor) &&
      phaseElapsed >= seat.impactBeatDelay;

    seat.crosshairGroup.visible = impactActive || isInspected;
    if (seat.crosshairGroup.visible) {
      seat.crosshairGroup.rotation.y = totalElapsed * 2.4;
      const pulseScale = 1 + Math.sin(totalElapsed * 6.5) * 0.1;
      seat.crosshairGroup.scale.setScalar(pulseScale);
    }

    // Subtle damped impact shake right after lasers hit at impactBeatDelay
    let recoilOffset = 0;
    if (
      seat.isTopTarget &&
      phaseElapsed >= seat.impactBeatDelay &&
      phaseElapsed <= seat.impactBeatDelay + 0.55
    ) {
      const t = phaseElapsed - seat.impactBeatDelay;
      recoilOffset = Math.sin(t * 28) * Math.exp(-t * 6) * 0.14;
    } else if (seat.isEliminatedThisTurn && phaseElapsed > seat.impactBeatDelay) {
      recoilOffset = 0.12;
    }

    const targetX = seat.basePos.x + seat.recoilDir.x * recoilOffset;
    const targetZ = seat.basePos.z + seat.recoilDir.y * recoilOffset;
    const isSunkenDead =
      !seat.isAlive &&
      !seat.isGrandChampion &&
      (!seat.isEliminatedThisTurn || phaseElapsed >= seat.impactBeatDelay + 0.35);

    const targetY = isInspected
      ? isSunkenDead
        ? -0.02
        : 0.12
      : seat.isGrandChampion
      ? 0.14
      : isSunkenDead
      ? -0.16
      : 0;

    if (isSunkenDead && !isInspected) {
      seat.statusRingMat.emissiveIntensity = THREE.MathUtils.lerp(
        seat.statusRingMat.emissiveIntensity,
        0,
        motionAlpha
      );
    }

    seat.root.position.x = THREE.MathUtils.lerp(
      seat.root.position.x,
      targetX,
      motionAlpha
    );
    seat.root.position.z = THREE.MathUtils.lerp(
      seat.root.position.z,
      targetZ,
      motionAlpha
    );
    seat.root.position.y = THREE.MathUtils.lerp(
      seat.root.position.y,
      targetY,
      motionAlpha
    );
  });
}

function animateLaserBeams(
  ctx: DeadLastArenaSceneContext,
  phaseElapsed: number
): void {
  // Beat 2: Sequential Clockwise 3D Laser Targeting Beams
  ctx.activeLasers.forEach((beam) => {
    if (phaseElapsed < beam.delay) {
      beam.beamExtendGroup.visible = false;
      beam.impactRing.visible = false;
    } else {
      beam.beamExtendGroup.visible = true;
      const progress = THREE.MathUtils.clamp(
        (phaseElapsed - beam.delay) / 0.28,
        0.01,
        1.0
      );
      beam.beamExtendGroup.scale.z = progress;

      if (progress >= 0.92) {
        beam.impactRing.visible = true;
        const ringPhase = ((phaseElapsed - beam.delay - 0.25) * 1.8) % 1;
        const ringScale = 0.8 + ringPhase * 1.35;
        beam.impactRing.scale.setScalar(ringScale);
        beam.impactRingMat.opacity = Math.max(0, (1 - ringPhase) * 0.8);
      } else {
        beam.impactRing.visible = false;
      }
    }
  });
}

function updateFocalLookAtAndSpotlight(
  ctx: DeadLastArenaSceneContext,
  orbit: DeadLastOrbitState,
  inspectedPlayerId: string | null,
  phaseElapsed: number,
  hasFocalTarget: boolean,
  focalWorldTarget: THREE.Vector3,
  currentLookAt: THREE.Vector3,
  targetLookAt: THREE.Vector3,
  focusSpotTargetPos: THREE.Vector3,
  dt: number
): void {
  // Camera Focal LookAt Choreography (yields if user manually orbits, unless inspecting a seat)
  const inspectedSeat = inspectedPlayerId
    ? ctx.activeSeats.find((s) => s.playerId === inspectedPlayerId)
    : undefined;

  const lookAlpha = dampAlpha(5.5, dt);
  if (inspectedSeat) {
    targetLookAt.set(
      inspectedSeat.basePos.x * 0.55,
      0.22,
      inspectedSeat.basePos.z * 0.55
    );
    focusSpotTargetPos.set(inspectedSeat.basePos.x, 2.2, inspectedSeat.basePos.z);
    ctx.focusSpot.position.lerp(focusSpotTargetPos, lookAlpha);
    ctx.focusSpot.intensity = THREE.MathUtils.lerp(
      ctx.focusSpot.intensity,
      2.4,
      lookAlpha
    );
  } else if (!orbit.userInteracted && hasFocalTarget && phaseElapsed >= 0.65) {
    targetLookAt.set(
      focalWorldTarget.x * 0.38,
      0.18,
      focalWorldTarget.z * 0.38
    );
    focusSpotTargetPos.set(focalWorldTarget.x, 2.2, focalWorldTarget.z);
    ctx.focusSpot.position.lerp(focusSpotTargetPos, lookAlpha);
    ctx.focusSpot.intensity = THREE.MathUtils.lerp(
      ctx.focusSpot.intensity,
      2.0,
      lookAlpha
    );
  } else {
    targetLookAt.set(0, 0.14, 0);
    ctx.focusSpot.intensity = THREE.MathUtils.lerp(
      ctx.focusSpot.intensity,
      0,
      lookAlpha
    );
  }
  currentLookAt.lerp(targetLookAt, lookAlpha);
}

/**
 * Pure per-frame choreography step for Dead Last 3D Arena:
 * modulates vault gear & phase lighting, animates bullion/showdown cards,
 * drives Beat 1–3 seat/laser reveal choreography, and positions orbit camera.
 */
export function stepDeadLastArenaFrame({
  ctx,
  camera,
  orbit,
  status,
  inspectedPlayerId,
  dt,
  totalElapsed,
  phaseElapsed,
  hasFocalTarget,
  focalWorldTarget,
  currentLookAt,
  targetLookAt,
  focusSpotTargetPos,
}: ArenaFrameTickInput): void {
  if (ctx) {
    updatePhaseLightingAndVaultGear(ctx.tableStage, status, totalElapsed);
    const motionAlpha = dampAlpha(10.0, dt);
    animateCenterVaultProps(ctx, totalElapsed, phaseElapsed, motionAlpha);
    animateSeatsBeatSequence(
      ctx,
      inspectedPlayerId,
      totalElapsed,
      phaseElapsed,
      motionAlpha
    );
    animateLaserBeams(ctx, phaseElapsed);
    updateFocalLookAtAndSpotlight(
      ctx,
      orbit,
      inspectedPlayerId,
      phaseElapsed,
      hasFocalTarget,
      focalWorldTarget,
      currentLookAt,
      targetLookAt,
      focusSpotTargetPos,
      dt
    );
  }

  const camAlpha = dampAlpha(7.2, dt);
  orbit.currentYaw = THREE.MathUtils.lerp(
    orbit.currentYaw,
    orbit.targetYaw,
    camAlpha
  );
  orbit.currentPitch = THREE.MathUtils.lerp(
    orbit.currentPitch,
    orbit.targetPitch,
    camAlpha
  );
  orbit.currentDistance = THREE.MathUtils.lerp(
    orbit.currentDistance,
    orbit.targetDistance,
    camAlpha
  );

  const idleSway = orbit.userInteracted ? 0 : Math.sin(totalElapsed * 0.18) * 0.08;
  const effectiveYaw = orbit.currentYaw + idleSway;
  const horizRadius = Math.cos(orbit.currentPitch) * orbit.currentDistance;
  const verticalY = Math.max(
    0.68,
    Math.sin(orbit.currentPitch) * orbit.currentDistance
  );

  camera.position.set(
    currentLookAt.x + Math.sin(effectiveYaw) * horizRadius,
    currentLookAt.y + verticalY,
    currentLookAt.z + Math.cos(effectiveYaw) * horizRadius
  );
  camera.lookAt(currentLookAt);
}
