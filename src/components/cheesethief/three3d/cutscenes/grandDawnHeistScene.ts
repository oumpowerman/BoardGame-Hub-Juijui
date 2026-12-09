import * as THREE from 'three';
import {
  createCuteMouseFigurine,
  createSwissCheeseWedge,
  createVolumetricBeamCone,
  dampAlpha,
  smoothBounce,
} from '../cheeseThiefModels';
import {
  BANDIT_RIM_STOP_X,
  BANDIT_RIM_STOP_Z,
  sampleRimSafeEscapeCurve,
} from '../cheeseThiefArenaHelpers';
import type {
  IpadGrandSceneController,
  IpadGrandSceneInitContext,
} from './types';

export function createGrandDawnHeist3DScene(
  init: IpadGrandSceneInitContext
): IpadGrandSceneController {
  const { scene, camera, stage } = init;

  const cheese = createSwissCheeseWedge(1.15);
  cheese.position.set(0, 0.1, 0);
  scene.add(cheese);

  const sunbeam = createVolumetricBeamCone({
    topRadius: 0.75,
    bottomRadius: 2.85,
    height: 6.8,
    colorHex: 0xffe08a,
    opacity: 0.0,
  });
  sunbeam.mesh.position.set(0.7, 3.1, -0.5);
  sunbeam.mesh.rotation.z = 0.28;
  scene.add(sunbeam.mesh);

  const dawnBandit = createCuteMouseFigurine({
    bodyColor: '#565266',
    isBandit: true,
    sleeping: false,
    scale: 1.12,
  });
  const facePlateAngle = Math.atan2(-BANDIT_RIM_STOP_X, -BANDIT_RIM_STOP_Z);
  dawnBandit.group.position.set(-3.25, 0, 0.2);
  dawnBandit.group.rotation.y = facePlateAngle;
  scene.add(dawnBandit.group);

  const burstCrumbs: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xfad04a,
    roughness: 0.42,
  });
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.055 + (i % 3) * 0.015, 0),
      crumbMat
    );
    m.visible = false;
    scene.add(m);
    const ang = (i / 16) * Math.PI * 2;
    burstCrumbs.push({
      mesh: m,
      vel: new THREE.Vector3(
        Math.cos(ang) * (1.0 + (i % 3) * 0.35),
        1.6 + (i % 4) * 0.38,
        Math.sin(ang) * (1.0 + (i % 3) * 0.35)
      ),
    });
  }

  camera.position.set(0.4, 2.35, 4.7);
  camera.lookAt(0, 0.45, 0);

  let crumbsBurst = false;
  const dawnBgTarget = new THREE.Color(0x362015);
  const currentBg = (scene.background as THREE.Color).clone();
  const escapePose = { x: 0, z: 0, headingY: 0 };

  return {
    initialLookAtY: 0.4,
    update: ({ t, dt, durationSec, targetCam, targetLook }) => {
      if (t < 1.25) {
        const p = THREE.MathUtils.smoothstep(t, 0, 1.15);
        dawnBandit.group.position.x = THREE.MathUtils.lerp(-3.25, BANDIT_RIM_STOP_X, p);
        dawnBandit.group.position.z = THREE.MathUtils.lerp(0.2, BANDIT_RIM_STOP_Z, p);
        dawnBandit.group.position.y =
          smoothBounce(t * 7) * 0.12 * (1 - p * 0.4);
        dawnBandit.group.rotation.y = facePlateAngle;
        dawnBandit.bodyGroup.rotation.x = 0.08;
        dawnBandit.headGroup.rotation.y = Math.sin(t * 9.5) * 0.58;
        cheese.position.set(0, 0.1 + Math.sin(t * 3.5) * 0.02, 0);
        sunbeam.material.opacity = THREE.MathUtils.lerp(0.0, 0.08, p);

        targetCam.set(
          THREE.MathUtils.lerp(-0.9, -0.45, p),
          THREE.MathUtils.lerp(2.4, 1.9, p),
          THREE.MathUtils.lerp(4.75, 3.7, p)
        );
        targetLook.set(-0.55, 0.55, 0.18);
      } else if (t < 2.4) {
        const p = THREE.MathUtils.clamp((t - 1.25) / 1.15, 0, 1);
        const hop = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.36;
        dawnBandit.group.position.set(BANDIT_RIM_STOP_X, hop, BANDIT_RIM_STOP_Z);
        dawnBandit.group.rotation.y = THREE.MathUtils.lerp(
          facePlateAngle,
          facePlateAngle - 0.35,
          p
        );
        dawnBandit.bodyGroup.rotation.x =
          Math.sin(Math.min(1, p * 1.5) * Math.PI) * 0.42;
        dawnBandit.headGroup.rotation.y = 0;
        dawnBandit.leftPaw.position.y = THREE.MathUtils.lerp(
          0.46,
          0.94,
          Math.min(1, p * 2)
        );
        dawnBandit.rightPaw.position.y = THREE.MathUtils.lerp(
          0.46,
          0.94,
          Math.min(1, p * 2)
        );

        const lift = THREE.MathUtils.smoothstep(p, 0.12, 0.72);
        cheese.position.set(
          THREE.MathUtils.lerp(0, BANDIT_RIM_STOP_X, lift),
          THREE.MathUtils.lerp(0.1, 1.44 + hop, lift) +
            Math.sin(lift * Math.PI) * 0.38,
          THREE.MathUtils.lerp(0, BANDIT_RIM_STOP_Z + 0.06, lift)
        );
        cheese.rotation.y += dt * 2.8;

        if (!crumbsBurst && p > 0.22) {
          crumbsBurst = true;
          stage.crumbsAndPawsGroup.visible = true;
          for (const c of burstCrumbs) {
            c.mesh.visible = true;
            c.mesh.position.set(0, 0.35, 0);
          }
        }

        targetCam.set(0.05, 2.0, 3.65);
        targetLook.set(-0.4, 0.88, 0.22);
      } else {
        const p = THREE.MathUtils.clamp((t - 2.4) / (durationSec - 2.4), 0, 1);
        const runEase = Math.pow(p, 1.3);
        sampleRimSafeEscapeCurve(runEase, escapePose, 4.9, 1.6);
        dawnBandit.group.position.set(
          escapePose.x,
          smoothBounce(t * 12) * 0.2,
          escapePose.z
        );
        dawnBandit.group.rotation.y = escapePose.headingY;
        dawnBandit.bodyGroup.rotation.x = 0.12;
        cheese.position.set(
          dawnBandit.group.position.x,
          1.44 + dawnBandit.group.position.y,
          dawnBandit.group.position.z
        );

        sunbeam.material.opacity = THREE.MathUtils.lerp(0.08, 0.34, p);
        currentBg.lerp(dawnBgTarget, dampAlpha(2.4, dt));
        (scene.background as THREE.Color).copy(currentBg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(currentBg);
        }

        targetCam.set(
          THREE.MathUtils.lerp(0.05, 0.85, p),
          THREE.MathUtils.lerp(2.0, 3.1, p),
          THREE.MathUtils.lerp(3.65, 3.95, p)
        );
        targetLook.set(
          THREE.MathUtils.lerp(-0.4, 0.2, p),
          0.22,
          THREE.MathUtils.lerp(0.22, 0.4, p)
        );
      }

      if (crumbsBurst) {
        for (const c of burstCrumbs) {
          if (!c.mesh.visible) continue;
          c.vel.y -= 5.2 * dt;
          c.mesh.position.addScaledVector(c.vel, dt);
          c.mesh.rotation.x += dt * 6;
          if (c.mesh.position.y < 0.04) {
            c.mesh.position.y = 0.04;
            c.vel.multiplyScalar(0.32);
            c.vel.y = Math.abs(c.vel.y) * 0.2;
          }
        }
      }
    },
    getStageStep: (t) => (t < 1.25 ? 0 : t < 2.4 ? 1 : 2),
  };
}
