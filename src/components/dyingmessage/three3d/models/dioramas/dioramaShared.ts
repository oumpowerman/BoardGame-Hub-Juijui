import * as THREE from 'three';
import { Evidence3DPropDescriptor } from '../propClassifier';

export interface DioramaMaterials {
  accentMat: THREE.MeshStandardMaterial;
  primaryMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  ivoryMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
}

export function createDioramaMaterials(
  descriptor: Evidence3DPropDescriptor
): DioramaMaterials {
  return {
    accentMat: new THREE.MeshStandardMaterial({
      color: descriptor.accentColorHex,
      roughness: 0.22,
      metalness: 0.72,
      emissive: descriptor.accentColorHex,
      emissiveIntensity: 0.18,
    }),
    primaryMat: new THREE.MeshStandardMaterial({
      color: descriptor.primaryColorHex,
      roughness: 0.58,
      metalness: 0.18,
    }),
    woodMat: new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.65,
      metalness: 0.08,
    }),
    steelMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.18,
      metalness: 0.88,
    }),
    ivoryMat: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.45,
      metalness: 0.08,
    }),
    darkMat: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.62,
      metalness: 0.22,
    }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    }),
  };
}
