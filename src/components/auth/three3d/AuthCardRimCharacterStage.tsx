import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArticulatedCharacterRig,
  AUTH_CHARACTER_CATALOG,
  AUTH_CHARACTER_ORDER,
  AuthCharacterId,
  AuthCharacterPose,
  buildDiceCharacterRig,
  buildDwarfCharacterRig,
  buildMouseCharacterRig,
  createRimContactShadow,
} from './authRimCharacterModels';

export interface AuthCardRimCharacterStageProps {
  characterId: AuthCharacterId;
  pose: AuthCharacterPose;
  /** 0..1 normalized cursor/typing progress across the active input */
  gazeRatio: number;
  /** Live character count in the active username input for relative step-by-step walking */
  typingLength?: number;
  prefersReducedMotion: boolean;
  onCycleCharacter: () => void;
}

const FRUSTUM_BOTTOM_Y = -0.04;
const FRUSTUM_TOP_Y = 1.44;
const FRUSTUM_VIEW_HEIGHT = FRUSTUM_TOP_Y - FRUSTUM_BOTTOM_Y;

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else if (child.material) {
        if ('map' in child.material && child.material.map) {
          (child.material.map as THREE.Texture).dispose();
        }
        child.material.dispose();
      }
    }
  });
}

const StaticSvgCharacterFallback: React.FC<{
  characterId: AuthCharacterId;
  pose: AuthCharacterPose;
  onCycleCharacter: () => void;
}> = ({ characterId, pose, onCycleCharacter }) => {
  const isCovering = pose === 'covering_eyes';
  const isTurningAway = pose === 'turning_away';
  const meta = AUTH_CHARACTER_CATALOG[characterId];

  return (
    <div className="flex items-end justify-center h-full">
      <button
        type="button"
        onClick={onCycleCharacter}
        aria-label={`เปลี่ยนตัวละคร ${meta.thaiName}`}
        className="cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 rounded-full"
      >
        <svg
          viewBox="0 0 88 64"
          className="w-20 h-16 block"
          aria-hidden="true"
        >
          <ellipse cx="44" cy="60" rx="22" ry="3.5" fill="rgba(120,53,15,0.18)" />
          {characterId === 'mouse' && (
            <g>
              <circle cx="28" cy="24" r="10" fill="#F6EFE6" stroke="#D6C7B2" strokeWidth="1.5" />
              {!isTurningAway && <circle cx="28" cy="24" r="6" fill="#F9A8D4" />}
              <circle cx="60" cy="24" r="10" fill="#F6EFE6" stroke="#D6C7B2" strokeWidth="1.5" />
              {!isTurningAway && <circle cx="60" cy="24" r="6" fill="#F9A8D4" />}
              <ellipse cx="44" cy="44" rx="15" ry="14" fill="#F6EFE6" stroke="#D6C7B2" strokeWidth="1.5" />
              <circle cx="44" cy="30" r="13" fill="#F6EFE6" stroke="#D6C7B2" strokeWidth="1.5" />
              <polygon points="37,17 52,17 46,9" fill="#FBBF24" />
              {isTurningAway ? (
                <path d="M44 50 Q58 46 60 35" fill="none" stroke="#F9A8D4" strokeWidth="3.5" strokeLinecap="round" />
              ) : (
                <>
                  <circle cx="39" cy="29" r="2.2" fill="#1E293B" />
                  <circle cx="49" cy="29" r="2.2" fill="#1E293B" />
                  <circle cx="44" cy="33" r="2.5" fill="#FB7185" />
                </>
              )}
            </g>
          )}
          {characterId === 'dwarf' && (
            <g>
              <rect x="31" y="36" width="26" height="22" rx="8" fill="#34D399" />
              <circle cx="44" cy="28" r="12" fill={isTurningAway ? '#F59E0B' : '#FDE2D8'} />
              {!isTurningAway && <path d="M32 30 Q44 48 56 30 Z" fill="#F59E0B" />}
              <path d="M31 25 A13 12 0 0 1 57 25 Z" fill="#FBBF24" />
              {isTurningAway ? (
                <line x1="34" y1="53" x2="54" y2="37" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
              ) : (
                <>
                  <circle cx="44" cy="18" r="3.5" fill="#FEF08A" />
                  <circle cx="39" cy="27" r="2" fill="#0F172A" />
                  <circle cx="49" cy="27" r="2" fill="#0F172A" />
                </>
              )}
            </g>
          )}
          {characterId === 'dice' && (
            <g>
              <rect x="29" y="22" width="30" height="30" rx="7" fill="#F5F0FF" stroke="#C4B5FD" strokeWidth="2" />
              <polygon points="37,22 44,14 51,22" fill="#FBBF24" />
              {isTurningAway ? (
                <>
                  <circle cx="37" cy="30" r="2.3" fill="#FDA4AF" />
                  <circle cx="44" cy="37" r="2.3" fill="#FDA4AF" />
                  <circle cx="51" cy="44" r="2.3" fill="#FDA4AF" />
                </>
              ) : (
                <>
                  <circle cx="38" cy="36" r="2.4" fill="#1E1B4B" />
                  <circle cx="50" cy="36" r="2.4" fill="#1E1B4B" />
                  <circle cx="34" cy="41" r="2.2" fill="#FDA4AF" />
                  <circle cx="54" cy="41" r="2.2" fill="#FDA4AF" />
                </>
              )}
            </g>
          )}
          {isCovering && (
            <g>
              <circle cx="38" cy="29" r="5" fill="#F9A8D4" />
              <circle cx="50" cy="29" r="5" fill="#F9A8D4" />
            </g>
          )}
        </svg>
      </button>
    </div>
  );
};

export const AuthCardRimCharacterStage: React.FC<
  AuthCardRimCharacterStageProps
> = ({
  characterId,
  pose,
  gazeRatio,
  typingLength = 0,
  prefersReducedMotion,
  onCycleCharacter,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [isHoveringCharacter, setIsHoveringCharacter] =
    useState<boolean>(false);

  const onCycleCharacterRef = useRef(onCycleCharacter);
  useEffect(() => {
    onCycleCharacterRef.current = onCycleCharacter;
  }, [onCycleCharacter]);

  // Store live reaction props in a ref so the WebGL loop reads them at 60fps without re-mounting
  const liveStateRef = useRef<{
    characterId: AuthCharacterId;
    pose: AuthCharacterPose;
    gazeRatio: number;
    typingLength: number;
    jumpImpulse: number;
  }>({
    characterId,
    pose,
    gazeRatio,
    typingLength,
    jumpImpulse: 0,
  });

  useEffect(() => {
    const prevChar = liveStateRef.current.characterId;
    const prevPose = liveStateRef.current.pose;
    liveStateRef.current.characterId = characterId;
    liveStateRef.current.pose = pose;
    liveStateRef.current.gazeRatio = gazeRatio;
    liveStateRef.current.typingLength = typingLength;

    if (
      prevChar !== characterId ||
      (prevPose !== 'celebrating' && pose === 'celebrating')
    ) {
      liveStateRef.current.jumpImpulse = 1;
    }
  }, [characterId, pose, gazeRatio, typingLength]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setClearColor(0x000000, 0);

    const initialW = Math.max(260, container.clientWidth || 540);
    const initialH = Math.max(96, container.clientHeight || 112);
    renderer.setSize(initialW, initialH);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio reflection environment map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Level asymmetric orthographic frustum: y=0 sits flush at bottom edge, ample headroom above y=1.05 even mid-jump
    const aspect = initialW / initialH;
    const halfWidth = (FRUSTUM_VIEW_HEIGHT * aspect) / 2;
    const camera = new THREE.OrthographicCamera(
      -halfWidth,
      halfWidth,
      FRUSTUM_TOP_Y,
      FRUSTUM_BOTTOM_Y,
      0.1,
      30
    );
    camera.position.set(0, 0, 6.5);
    camera.lookAt(0, 0, 0);

    // Warm/Cool 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0xede9fe, 1.08);
    hemiLight.position.set(0, 6, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e6, 1.55);
    keyLight.position.set(3.2, 5.4, 4.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.78);
    fillLight.position.set(-3.5, 2.5, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfbcfe8, 0.85);
    rimLight.position.set(0, 3.8, -4.0);
    scene.add(rimLight);

    // Actor Carrier + Grounded Contact Shadow right on y = 0 (actual card top edge)
    const actorCarrier = new THREE.Group();
    scene.add(actorCarrier);

    const contactShadow = createRimContactShadow();
    contactShadow.position.y = 0.005;
    actorCarrier.add(contactShadow);

    // Invisible generous hit proxy for clean direct-click raycasting on the character
    const hitProxyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxyMesh.position.set(0, 0.56, 0);
    actorCarrier.add(hitProxyMesh);

    // Build all 3 composite rigs upfront so switching is instant with zero GC spikes
    const rigs: Record<AuthCharacterId, ArticulatedCharacterRig> = {
      mouse: buildMouseCharacterRig(),
      dwarf: buildDwarfCharacterRig(),
      dice: buildDiceCharacterRig(),
    };

    AUTH_CHARACTER_ORDER.forEach((id) => {
      rigs[id].root.visible = id === liveStateRef.current.characterId;
      actorCarrier.add(rigs[id].root);
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pre-allocated raycaster helpers (zero per-event GC)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const isPointerOverCharacter = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      return raycaster.intersectObject(hitProxyMesh, false).length > 0;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = isPointerOverCharacter(e.clientX, e.clientY);
      setIsHoveringCharacter((prev) => (prev === hit ? prev : hit));
    };

    const handlePointerLeave = () => {
      setIsHoveringCharacter(false);
    };

    const handleCanvasClick = (e: MouseEvent) => {
      if (isPointerOverCharacter(e.clientX, e.clientY)) {
        onCycleCharacterRef.current();
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('click', handleCanvasClick);

    // Kinematics state (pre-allocated scalars)
    let walkX = -0.6;
    let walkDir = 1;
    let walkPhase = 0;
    let currentYaw = 0.45;
    let currentHeadYaw = 0;
    let currentHeadPitch = 0;
    let currentBodyRollZ = 0;
    let leftArmRotX = 0;
    let leftArmRotZ = 0;
    let rightArmRotX = 0;
    let rightArmRotZ = 0;
    let jumpY = 0;
    let jumpVel = 0;
    let spinBoost = 0;
    let activeDisplayedId: AuthCharacterId = liveStateRef.current.characterId;

    // Relative keystroke step state for 'typing_name'
    let wasTypingName = false;
    let typingTargetX = walkX;
    let lastTypedLength = liveStateRef.current.typingLength;
    let stepImpulse = 0;
    let stepDir = 1;
    let typingStepPhase = 0;

    const clock = new THREE.Clock();
    let frameId = 0;
    let isDisposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (isDisposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const {
        characterId: targetCharId,
        pose: activePose,
        gazeRatio: activeGaze,
        typingLength: activeTypingLength,
      } = liveStateRef.current;

      if (activeDisplayedId !== targetCharId) {
        rigs[activeDisplayedId].root.visible = false;
        rigs[targetCharId].root.visible = true;
        activeDisplayedId = targetCharId;
      }

      if (liveStateRef.current.jumpImpulse > 0) {
        jumpVel = 2.42;
        spinBoost = Math.PI * 2;
        liveStateRef.current.jumpImpulse = 0;
      }

      const rig = rigs[activeDisplayedId];
      const currentAspect =
        (renderer.domElement.clientWidth || initialW) /
        Math.max(1, renderer.domElement.clientHeight || initialH);
      const currentHalfWidth = (FRUSTUM_VIEW_HEIGHT * currentAspect) / 2;
      // Stay safely inside the rounded top corners of the card
      const halfSpan = Math.max(0.65, currentHalfWidth - 0.85);

      let targetYaw = 0;
      let targetHeadYaw = 0;
      let targetHeadPitch = 0;
      let targetBodyRollZ = 0;
      let targetLeftArmX = 0;
      let targetLeftArmZ = 0.12;
      let targetRightArmX = 0;
      let targetRightArmZ = -0.12;
      let legSwing = 0;
      let bobY = 0;

      if (activePose !== 'typing_name') {
        wasTypingName = false;
        stepImpulse = 0;
      }

      if (activePose === 'walking') {
        const speed = 0.72;
        walkX += walkDir * speed * dt;
        if (walkX > halfSpan) {
          walkX = halfSpan;
          walkDir = -1;
        } else if (walkX < -halfSpan) {
          walkX = -halfSpan;
          walkDir = 1;
        }
        walkPhase += dt * 7.5;
        legSwing = Math.sin(walkPhase) * 0.55;
        bobY = Math.abs(Math.cos(walkPhase)) * 0.048;
        targetYaw = walkDir > 0 ? 0.52 : -0.52;
        targetLeftArmX = -legSwing * 0.75;
        targetRightArmX = legSwing * 0.75;
        targetHeadYaw = Math.sin(elapsed * 1.6) * 0.14;
      } else if (activePose === 'typing_name') {
        // 1. Stop right in place when the user first clicks/focuses the username input!
        if (!wasTypingName) {
          wasTypingName = true;
          typingTargetX = THREE.MathUtils.clamp(walkX, -halfSpan, halfSpan);
          lastTypedLength = activeTypingLength;
          stepImpulse = 0;
        } else if (activeTypingLength !== lastTypedLength) {
          // 2. Step right (+1) when typing characters, or step left (-1) when deleting!
          const deltaChars = activeTypingLength - lastTypedLength;
          lastTypedLength = activeTypingLength;
          stepDir = deltaChars > 0 ? 1 : -1;
          const stepOffset =
            Math.sign(deltaChars) * Math.min(Math.abs(deltaChars), 3) * 0.135;
          typingTargetX = THREE.MathUtils.clamp(
            typingTargetX + stepOffset,
            -halfSpan,
            halfSpan
          );
          stepImpulse = 1;
        } else {
          typingTargetX = THREE.MathUtils.clamp(
            typingTargetX,
            -halfSpan,
            halfSpan
          );
        }

        walkX = THREE.MathUtils.damp(walkX, typingTargetX, 11, dt);
        stepImpulse = THREE.MathUtils.damp(stepImpulse, 0, 5.8, dt);
        if (stepImpulse < 0.005) {
          stepImpulse = 0;
        }

        // 3. Brisk short-step cadence, body waddle, and arm swing on each keystroke
        typingStepPhase += dt * (4.5 + stepImpulse * 15.5);
        legSwing = Math.sin(typingStepPhase) * 0.65 * stepImpulse;
        bobY =
          Math.abs(Math.sin(typingStepPhase)) * 0.062 * stepImpulse +
          Math.sin(elapsed * 4.2) * 0.012;
        targetBodyRollZ = Math.cos(typingStepPhase) * 0.145 * stepImpulse;

        targetYaw = stepDir * 0.36 * stepImpulse;
        targetHeadYaw =
          stepDir * 0.16 * stepImpulse + (activeGaze - 0.5) * 0.22;
        targetHeadPitch = 0.24 - stepImpulse * 0.04;

        targetLeftArmX = -0.3 - legSwing * 0.88;
        targetRightArmX = -0.3 + legSwing * 0.88;
        targetLeftArmZ = 0.15 + stepImpulse * 0.15;
        targetRightArmZ = -0.15 - stepImpulse * 0.15;
      } else if (activePose === 'covering_eyes') {
        targetYaw = 0;
        targetHeadPitch = 0.06;
        targetLeftArmX = -2.35;
        targetLeftArmZ = -0.46;
        targetRightArmX = -2.35;
        targetRightArmZ = 0.46;
      } else if (activePose === 'turning_away') {
        // Politely turn 180 degrees around when the user reveals their PIN!
        targetYaw = Math.PI;
        targetHeadYaw = Math.sin(elapsed * 1.4) * 0.08;
        targetHeadPitch = -0.05;
        targetLeftArmX = 0.28;
        targetLeftArmZ = -0.18;
        targetRightArmX = 0.28;
        targetRightArmZ = 0.18;
        bobY = Math.sin(elapsed * 3.2) * 0.015;
      } else if (activePose === 'startled') {
        targetYaw = 0;
        targetHeadYaw = Math.sin(elapsed * 28) * 0.38;
        targetLeftArmX = -1.4;
        targetLeftArmZ = 0.5;
        targetRightArmX = -1.4;
        targetRightArmZ = -0.5;
        bobY = 0.05;
      } else if (activePose === 'celebrating') {
        targetYaw = 0;
        targetLeftArmX = -2.6;
        targetLeftArmZ = 0.35;
        targetRightArmX = -2.6;
        targetRightArmZ = -0.35;
        bobY = Math.abs(Math.sin(elapsed * 9)) * 0.14;
      }

      if (jumpY > 0 || jumpVel !== 0) {
        jumpY += jumpVel * dt;
        jumpVel -= 12.2 * dt;
        if (jumpY <= 0) {
          jumpY = 0;
          jumpVel = 0;
        }
      }
      if (spinBoost > 0.01) {
        spinBoost = THREE.MathUtils.damp(spinBoost, 0, 8, dt);
      } else {
        spinBoost = 0;
      }

      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 10, dt);
      currentHeadYaw = THREE.MathUtils.damp(
        currentHeadYaw,
        targetHeadYaw,
        11,
        dt
      );
      currentHeadPitch = THREE.MathUtils.damp(
        currentHeadPitch,
        targetHeadPitch,
        11,
        dt
      );
      currentBodyRollZ = THREE.MathUtils.damp(
        currentBodyRollZ,
        targetBodyRollZ,
        13,
        dt
      );
      leftArmRotX = THREE.MathUtils.damp(leftArmRotX, targetLeftArmX, 13, dt);
      leftArmRotZ = THREE.MathUtils.damp(leftArmRotZ, targetLeftArmZ, 13, dt);
      rightArmRotX = THREE.MathUtils.damp(
        rightArmRotX,
        targetRightArmX,
        13,
        dt
      );
      rightArmRotZ = THREE.MathUtils.damp(
        rightArmRotZ,
        targetRightArmZ,
        13,
        dt
      );

      actorCarrier.position.x = walkX;
      rig.root.position.y = bobY + jumpY;
      rig.root.rotation.y = currentYaw + spinBoost;
      rig.bodyGroup.rotation.z = currentBodyRollZ;
      hitProxyMesh.position.y = 0.56 + bobY + jumpY;

      rig.headGroup.rotation.y = currentHeadYaw;
      rig.headGroup.rotation.x = currentHeadPitch;

      rig.leftArmPivot.rotation.x = leftArmRotX;
      rig.leftArmPivot.rotation.z = leftArmRotZ;
      rig.rightArmPivot.rotation.x = rightArmRotX;
      rig.rightArmPivot.rotation.z = rightArmRotZ;

      rig.leftLegPivot.rotation.x = legSwing;
      rig.rightLegPivot.rotation.x = -legSwing;

      const shadowScale = Math.max(0.55, 1 - (bobY + jumpY) * 0.75);
      contactShadow.scale.set(shadowScale, shadowScale, 1);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = Math.max(240, container.clientWidth || initialW);
      const h = Math.max(96, container.clientHeight || initialH);
      const nextAspect = w / h;
      const nextHalfW = (FRUSTUM_VIEW_HEIGHT * nextAspect) / 2;
      camera.left = -nextHalfW;
      camera.right = nextHalfW;
      camera.top = FRUSTUM_TOP_Y;
      camera.bottom = FRUSTUM_BOTTOM_Y;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    frameId = requestAnimationFrame(tick);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener(
        'pointerleave',
        handlePointerLeave
      );
      renderer.domElement.removeEventListener('click', handleCanvasClick);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      envTexture.dispose();
      disposeObject3D(scene);
      renderer.dispose();
    };
  }, [prefersReducedMotion]);

  return (
    <div className="relative w-full h-[82px] sm:h-[104px] -mb-[2px] z-20 select-none">
      {prefersReducedMotion || webglFailed ? (
        <StaticSvgCharacterFallback
          characterId={characterId}
          pose={pose}
          onCycleCharacter={onCycleCharacter}
        />
      ) : (
        <div
          ref={canvasMountRef}
          className={`w-full h-full ${isHoveringCharacter ? 'cursor-pointer' : 'cursor-default'}`}
        />
      )}
    </div>
  );
};
