import * as THREE from 'three';
import { disposeObjectTree } from '../../../../utils/three3d/rendererCore';
import { LaserBeam3DHandle } from './types';

/**
 * Builds a volumetric 3D Laser Targeting Beam from a voter's card to their target's seat plinth
 */
export function create3DLaserBeamAssembly(options: {
  id: string;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  colorHex: string;
  isTargetHit: boolean;
  delay: number;
}): LaserBeam3DHandle {
  const { id, fromPos, toPos, colorHex, isTargetHit, delay } = options;
  const root = new THREE.Group();

  const delta = new THREE.Vector3().subVectors(toPos, fromPos);
  const distance = Math.max(delta.length(), 0.01);

  const beamExtendGroup = new THREE.Group();
  beamExtendGroup.position.copy(fromPos);
  beamExtendGroup.lookAt(toPos);
  beamExtendGroup.scale.set(1, 1, 0.001);

  const beamColor = new THREE.Color(isTargetHit ? '#f43f5e' : colorHex);

  // Inner high-intensity laser core
  const coreGeo = new THREE.CylinderGeometry(
    isTargetHit ? 0.022 : 0.015,
    isTargetHit ? 0.022 : 0.015,
    distance,
    10
  );
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, distance * 0.5);
  const coreMesh = new THREE.Mesh(
    coreGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  beamExtendGroup.add(coreMesh);

  // Outer volumetric laser glow sheath
  const glowGeo = new THREE.CylinderGeometry(
    isTargetHit ? 0.055 : 0.036,
    isTargetHit ? 0.055 : 0.036,
    distance,
    12
  );
  glowGeo.rotateX(Math.PI / 2);
  glowGeo.translate(0, 0, distance * 0.5);
  const glowMesh = new THREE.Mesh(
    glowGeo,
    new THREE.MeshBasicMaterial({
      color: beamColor,
      transparent: true,
      opacity: isTargetHit ? 0.65 : 0.45,
      depthWrite: false,
    })
  );
  beamExtendGroup.add(glowMesh);
  root.add(beamExtendGroup);

  // Target impact pulse ring at toPos
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: beamColor,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const impactRing = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.28, 24),
    impactRingMat
  );
  impactRing.rotation.x = -Math.PI / 2;
  impactRing.position.set(toPos.x, 0.08, toPos.z);
  root.add(impactRing);

  return {
    id,
    root,
    beamExtendGroup,
    impactRing,
    impactRingMat,
    delay,
    disposeBeam: () => disposeObjectTree(root),
  };
}
