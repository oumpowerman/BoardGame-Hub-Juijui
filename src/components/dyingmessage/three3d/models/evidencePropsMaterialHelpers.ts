import * as THREE from 'three';

export function createPropStandardMat(
  color: number,
  roughness: number,
  metalness?: number
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    ...(metalness !== undefined ? { metalness } : {}),
  });
}

export function createPropEmissiveMat(
  color: number,
  emissiveIntensity: number,
  roughness?: number,
  metalness?: number
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity,
    ...(roughness !== undefined ? { roughness } : {}),
    ...(metalness !== undefined ? { metalness } : {}),
  });
}

export function createPropClearcoatMat(
  color: number,
  roughness: number,
  metalness: number,
  clearcoat = 0.85
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat,
  });
}
