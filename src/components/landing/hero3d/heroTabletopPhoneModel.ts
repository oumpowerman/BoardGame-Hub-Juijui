import * as THREE from 'three';
import { createPhoneBrandScreenTexture } from './heroTabletopTextures';

export function createRoundedRectShape(
  w: number,
  h: number,
  r: number
): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  shape.moveTo(-hw + rad, -hh);
  shape.lineTo(hw - rad, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  shape.lineTo(hw, hh - rad);
  shape.quadraticCurveTo(hw, hh, hw - rad, hh);
  shape.lineTo(-hw + rad, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  shape.lineTo(-hw, -hh + rad);
  shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return shape;
}

/**
 * Builds a rounded rectangle ShapeGeometry whose UV coordinates are strictly
 * normalized to [0, 1] x [0, 1] so CanvasTexture screens map edge-to-edge
 * with rounded corners and zero square-corner bleed.
 */
export function createNormalizedRoundedScreenGeometry(
  w: number,
  h: number,
  r: number
): THREE.ShapeGeometry {
  const shape = createRoundedRectShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, 10);
  const pos = geo.getAttribute('position');
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + w / 2) / w;
    uvs[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

export function buildBoardgameHubPhone(maxAnisotropy: number): THREE.Group {
  const phone = new THREE.Group();
  const phoneW = 1.12;
  const phoneH = 2.24;
  const frameDepth = 0.11;
  const bevelT = 0.022;
  const frontZ = frameDepth * 0.5 + bevelT;
  const backZ = -frontZ;

  // 1. Brushed titanium-slate chassis
  const chassisGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(phoneW, phoneH, 0.17),
    {
      depth: frameDepth,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.026,
      bevelThickness: bevelT,
    }
  );
  chassisGeo.center();
  const chassis = new THREE.Mesh(
    chassisGeo,
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.26,
      metalness: 0.85,
    })
  );
  chassis.castShadow = true;
  phone.add(chassis);

  // 2. Champagne-gold tactile side buttons
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.2,
    metalness: 0.92,
  });
  const powerBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.28, 0.045),
    goldMat
  );
  powerBtn.position.set(phoneW * 0.5 + 0.032, 0.28, 0);
  phone.add(powerBtn);

  const volUp = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.17, 0.042),
    goldMat
  );
  volUp.position.set(-phoneW * 0.5 - 0.032, 0.44, 0);
  const volDown = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.17, 0.042),
    goldMat
  );
  volDown.position.set(-phoneW * 0.5 - 0.032, 0.2, 0);
  phone.add(volUp, volDown);

  // 3. Glossy dark front bezel glass
  const bezelGeo = createNormalizedRoundedScreenGeometry(
    phoneW * 0.96,
    phoneH * 0.97,
    0.15
  );
  const bezel = new THREE.Mesh(
    bezelGeo,
    new THREE.MeshStandardMaterial({
      color: 0x0b1120,
      roughness: 0.12,
      metalness: 0.32,
    })
  );
  bezel.position.z = frontZ + 0.008;
  phone.add(bezel);

  // 4. Rounded-corner luminous "Boardgame ฮับ" display
  const screenTex = createPhoneBrandScreenTexture(maxAnisotropy);
  const screenGeo = createNormalizedRoundedScreenGeometry(
    phoneW * 0.895,
    phoneH * 0.92,
    0.12
  );
  const screen = new THREE.Mesh(
    screenGeo,
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissive: new THREE.Color(0xfff5e4),
      emissiveMap: screenTex,
      emissiveIntensity: 0.34,
      roughness: 0.18,
      metalness: 0.04,
    })
  );
  screen.position.z = frontZ + 0.018;
  phone.add(screen);

  // 5. Rear matte glass plate & pro triple-lens camera island
  const rearGlass = new THREE.Mesh(
    bezelGeo,
    new THREE.MeshStandardMaterial({
      color: 0x263143,
      roughness: 0.35,
      metalness: 0.52,
    })
  );
  rearGlass.position.z = backZ - 0.008;
  rearGlass.rotation.y = Math.PI;
  phone.add(rearGlass);

  const camIslandGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(0.42, 0.44, 0.08),
    {
      depth: 0.025,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.01,
      bevelThickness: 0.008,
    }
  );
  camIslandGeo.center();
  const camIsland = new THREE.Mesh(
    camIslandGeo,
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.22,
      metalness: 0.78,
    })
  );
  camIsland.position.set(-0.24, 0.7, backZ - 0.024);
  phone.add(camIsland);

  const lensRingGeo = new THREE.TorusGeometry(0.072, 0.012, 10, 20);
  const lensCoreGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.022, 18);
  const lensCoreMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.95,
  });
  for (const [lx, ly] of [
    [-0.33, 0.8],
    [-0.33, 0.61],
    [-0.15, 0.7],
  ]) {
    const core = new THREE.Mesh(lensCoreGeo, lensCoreMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(lx, ly, backZ - 0.042);
    const ring = new THREE.Mesh(lensRingGeo, goldMat);
    ring.position.set(lx, ly, backZ - 0.048);
    phone.add(core, ring);
  }

  return phone;
}
