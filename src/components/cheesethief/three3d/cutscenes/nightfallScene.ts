import * as THREE from 'three';
import {
  createClockHourPegs,
  createCuteMouseFigurine,
  createSwissCheeseWedge,
  getMouseColorForPlayer,
} from '../cheeseThiefModels';
import type {
  IpadGrandSceneController,
  IpadGrandSceneInitContext,
} from './types';

export function createNightfall3DScene(
  init: IpadGrandSceneInitContext
): IpadGrandSceneController {
  const { scene, camera, lantern, heroSpot, players } = init;

  const clockPegs = createClockHourPegs(1.65);
  scene.add(clockPegs.group);

  const cheese = createSwissCheeseWedge(1.15);
  cheese.position.set(0, 0.1, 0);
  scene.add(cheese);

  const nightMice: ReturnType<typeof createCuteMouseFigurine>[] = [];
  const count = Math.min(Math.max(players.length, 4), 8);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    const m = createCuteMouseFigurine({
      bodyColor: getMouseColorForPlayer(players[i]?.id || `m${i}`, i),
      sleeping: false,
      scale: 0.9,
    });
    m.group.position.set(Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1);
    m.group.lookAt(0, 0, 0);
    scene.add(m.group);
    nightMice.push(m);
  }

  camera.position.set(0, 4.8, 6.1);
  camera.lookAt(0, 0.3, 0);

  return {
    initialLookAtY: 0.4,
    update: ({ t, durationSec, targetCam, targetLook }) => {
      const p = THREE.MathUtils.clamp(t / durationSec, 0, 1);
      lantern.flameLight.intensity = THREE.MathUtils.lerp(2.4, 1.3, p);
      heroSpot.intensity = THREE.MathUtils.lerp(2.6, 1.45, p);

      const litHour = Math.floor(p * 6) + 1;
      for (const peg of clockPegs.pegs) {
        peg.glowMat.emissiveIntensity = peg.hour <= litHour ? 1.85 : 0.1;
        peg.glowMat.color.setHex(peg.hour <= litHour ? 0xffdf59 : 0x302642);
      }

      for (const m of nightMice) {
        const sleepBlend = THREE.MathUtils.smoothstep(p, 0.2, 0.85);
        m.bodyGroup.rotation.x = sleepBlend * 0.25;
        m.headGroup.rotation.x = sleepBlend * 0.34;
        m.awakeEyes.visible = sleepBlend < 0.55;
        m.sleepyEyes.visible = sleepBlend >= 0.55;
      }

      const yaw = THREE.MathUtils.lerp(-0.4, 0.45, p);
      targetCam.set(
        Math.sin(yaw) * 5.6,
        THREE.MathUtils.lerp(5.2, 3.6, p),
        Math.cos(yaw) * 5.6
      );
      targetLook.set(0, 0.3, 0);
    },
    getStageStep: (t) => (t < 1.1 ? 0 : 1),
  };
}
