import * as THREE from 'three';
import confetti from 'canvas-confetti';
import {
  attachFallMouseHat,
  createCuteMouseFigurine,
  createSwissCheeseWedge,
  createVolumetricBeamCone,
  dampAlpha,
  getMouseColorForPlayer,
} from '../cheeseThiefModels';
import type {
  IpadGrandSceneController,
  IpadGrandSceneInitContext,
} from './types';

export function createVerdictSpotlight3DScene(
  init: IpadGrandSceneInitContext
): IpadGrandSceneController {
  const { scene, camera, stage, heroSpot, accusedPlayer, accusedIdx } = init;

  stage.plateGroup.visible = false;

  const sunbeam = createVolumetricBeamCone({
    topRadius: 0.75,
    bottomRadius: 2.85,
    height: 6.8,
    colorHex: 0xfacc15,
    opacity: 0.28,
  });
  sunbeam.mesh.position.set(0, 3.2, 0);
  scene.add(sunbeam.mesh);

  const verdictPedestal = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.32, 0.28, 36),
    new THREE.MeshStandardMaterial({
      color: 0x5d351c,
      roughness: 0.38,
      metalness: 0.14,
    })
  );
  base.position.y = 0.14;
  base.receiveShadow = true;
  verdictPedestal.add(base);

  const brassTrim = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.04, 10, 40),
    new THREE.MeshStandardMaterial({
      color: 0xf2bf49,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  brassTrim.rotation.x = Math.PI / 2;
  brassTrim.position.y = 0.27;
  verdictPedestal.add(brassTrim);

  const colorHex = getMouseColorForPlayer(
    accusedPlayer?.id || 'accused',
    accusedIdx
  );

  const verdictMouseMystery = createCuteMouseFigurine({
    bodyColor: colorHex,
    isBandit: false,
    sleeping: false,
    scale: 1.38,
  });
  verdictMouseMystery.group.position.y = 0.28;
  verdictPedestal.add(verdictMouseMystery.group);

  const isActualThief = accusedPlayer?.role === 'cheese_thief';
  const isActualFall = accusedPlayer?.role === 'fall_mouse';
  const verdictMouseRevealed = createCuteMouseFigurine({
    bodyColor: colorHex,
    isBandit: isActualThief,
    sleeping: false,
    scale: 1.38,
  });
  if (isActualFall) {
    attachFallMouseHat(verdictMouseRevealed.headGroup);
  }
  verdictMouseRevealed.group.position.y = 0.28;
  verdictMouseRevealed.group.visible = false;
  verdictPedestal.add(verdictMouseRevealed.group);

  let verdictCheeseTrophy: THREE.Group | null = null;
  if (isActualThief) {
    verdictCheeseTrophy = createSwissCheeseWedge(0.95);
    verdictCheeseTrophy.position.set(0, 2.25, 0.18);
    verdictCheeseTrophy.visible = false;
    verdictPedestal.add(verdictCheeseTrophy);
  }

  scene.add(verdictPedestal);
  camera.position.set(0, 2.55, 4.7);
  camera.lookAt(0, 1.05, 0);

  let confettiFired = false;

  return {
    initialLookAtY: 1.05,
    update: ({ t, dt, targetCam, targetLook }) => {
      const revealed = t >= 2.1;
      if (!revealed) {
        const p = t / 2.1;
        verdictPedestal.rotation.y = t * (2.2 + p * 4.5);
        sunbeam.material.color.setHex(
          Math.floor(t * 3) % 2 === 0 ? 0xfacc15 : 0xf43f5e
        );
        sunbeam.material.opacity = 0.28 + Math.sin(t * 10) * 0.06;
        targetCam.set(
          Math.sin(t * 0.9) * 1.4,
          THREE.MathUtils.lerp(2.7, 2.0, p),
          THREE.MathUtils.lerp(4.7, 3.55, p)
        );
        targetLook.set(0, 1.05, 0);
      } else {
        verdictMouseMystery.group.visible = false;
        verdictMouseRevealed.group.visible = true;
        if (verdictCheeseTrophy) {
          verdictCheeseTrophy.visible = true;
          verdictCheeseTrophy.rotation.y = t * 2.2;
        }
        const rt = t - 2.1;
        const jump =
          Math.max(0, Math.sin(Math.min(1, rt * 2.6) * Math.PI)) * 0.45;
        verdictMouseRevealed.group.position.y = 0.28 + jump;
        verdictMouseRevealed.leftPaw.position.y = 0.85;
        verdictMouseRevealed.rightPaw.position.y = 0.85;
        verdictPedestal.rotation.y = THREE.MathUtils.lerp(
          verdictPedestal.rotation.y,
          Math.round(verdictPedestal.rotation.y / (Math.PI * 2)) * Math.PI * 2,
          dampAlpha(6.0, dt)
        );
        sunbeam.material.color.setHex(isActualThief ? 0xf43f5e : 0x34d399);
        sunbeam.material.opacity = 0.34;
        heroSpot.intensity = 3.2;

        if (!confettiFired) {
          confettiFired = true;
          try {
            void confetti({
              particleCount: 110,
              spread: 85,
              origin: { y: 0.55 },
              colors: ['#F59E0B', '#FDE047', '#10B981', '#F43F5E'],
            });
          } catch {
            // Ignore in headless env
          }
        }

        targetCam.set(Math.sin(rt * 0.8) * 0.75, 1.95, 3.35);
        targetLook.set(0, 1.15, 0);
      }
    },
    getStageStep: (t) => (t < 0.7 ? 3 : t < 1.4 ? 2 : t < 2.1 ? 1 : 0),
  };
}
