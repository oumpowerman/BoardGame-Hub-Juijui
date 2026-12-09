import * as THREE from 'three';
import { createWoodGrainTexture } from '../../../../utils/three3d/rendererCore';
import {
  createProcedural3DCrowbar,
  createProcedural3DMagnifyingGlass,
} from './evidencePropsItems';

function createForensicCuttingMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(512, 288, 80, 512, 288, 600);
    grad.addColorStop(0, '#132033');
    grad.addColorStop(1, '#090F1A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 576);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 1024; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, 552);
      ctx.stroke();
    }
    for (let y = 32; y < 576; y += 32) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(1000, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 24, 976, 528);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 3;
    const corners: [number, number, number, number][] = [
      [34, 34, 1, 1],
      [990, 34, -1, 1],
      [34, 542, 1, -1],
      [990, 542, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 32, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * 32);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
    for (let x = 64; x <= 960; x += 16) {
      const tall = x % 64 === 0;
      ctx.fillRect(x, 536 - (tall ? 12 : 6), 1.5, tall ? 12 : 6);
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(512, 288, 130, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createEvidenceTentNumberTexture(num: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNumberedEvidenceTent(num: number): THREE.Group {
  const tent = new THREE.Group();
  const faceTex = createEvidenceTentNumberTexture(num);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.35,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const backYellowMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.4,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const panelGeo = new THREE.PlaneGeometry(0.22, 0.24);
  const frontPanel = new THREE.Mesh(panelGeo, faceMat);
  frontPanel.position.set(0, 0.108, 0.048);
  frontPanel.rotation.x = -0.38;
  frontPanel.castShadow = true;
  tent.add(frontPanel);

  const backPanel = new THREE.Mesh(panelGeo, backYellowMat);
  backPanel.position.set(0, 0.108, -0.048);
  backPanel.rotation.x = 0.38;
  backPanel.castShadow = true;
  tent.add(backPanel);

  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8),
    backYellowMat
  );
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, 0.218, 0);
  tent.add(ridge);

  return tent;
}

/**
 * Creates the 3D Detective Noir Evidence Tabletop Stage:
 * - Rich dark walnut desk surface with procedural wood grain & brass trim
 * - Forensic evidence cutting mat with metric grid & red string investigation pins
 * - Vintage Green-Shade Brass Banker's Desk Lamp casting a warm spotlight
 * - Crime Scene 3D Props resting on the table edges (crowbar, magnifier, numbered tents)
 */
export function createDetectiveNoirTableStage(): {
  group: THREE.Group;
  lampLight: THREE.SpotLight;
  lampShadeMat: THREE.MeshStandardMaterial;
  tableCrowbar: THREE.Group;
  tableMagnifier: THREE.Group;
} {
  const group = new THREE.Group();

  const walnutTex = createWoodGrainTexture('#3D2416', '#1B0E07', 512);
  walnutTex.repeat.set(3, 3);
  const woodMat = new THREE.MeshStandardMaterial({
    map: walnutTex,
    roughness: 0.42,
    metalness: 0.1,
  });
  const brassRimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.22,
    metalness: 0.9,
  });
  const matTex = createForensicCuttingMatTexture();
  const feltMat = new THREE.MeshStandardMaterial({
    map: matTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const feltEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.35,
  });

  const tableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.1, 5.32, 0.34, 64),
    woodMat
  );
  tableBase.position.y = -0.17;
  tableBase.receiveShadow = true;
  group.add(tableBase);

  const brassBorder = new THREE.Mesh(
    new THREE.TorusGeometry(5.09, 0.065, 16, 72),
    brassRimMat
  );
  brassBorder.rotation.x = Math.PI / 2;
  brassBorder.position.y = -0.015;
  group.add(brassBorder);

  const evidenceMat = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.032, 3.6),
    [feltEdgeMat, feltEdgeMat, feltMat, feltEdgeMat, feltEdgeMat, feltEdgeMat]
  );
  evidenceMat.position.y = 0.016;
  evidenceMat.receiveShadow = true;
  group.add(evidenceMat);

  const pinGeo = new THREE.CylinderGeometry(0.036, 0.014, 0.11, 14);
  const pinCapGeo = new THREE.SphereGeometry(0.044, 14, 14);
  const redPinMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    roughness: 0.22,
    clearcoat: 0.85,
  });
  const pinCoords: [number, number][] = [
    [-2.85, -1.55],
    [0, -1.62],
    [2.85, -1.55],
    [-2.9, 1.55],
    [2.9, 1.55],
  ];
  for (const [px, pz] of pinCoords) {
    const pinShaft = new THREE.Mesh(pinGeo, brassRimMat);
    pinShaft.position.set(px, 0.075, pz);
    group.add(pinShaft);

    const pinHead = new THREE.Mesh(pinCapGeo, redPinMat);
    pinHead.position.set(px, 0.135, pz);
    pinHead.castShadow = true;
    group.add(pinHead);
  }

  const stringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.85, 0.085, -1.55),
    new THREE.Vector3(0, 0.085, -1.62),
    new THREE.Vector3(2.85, 0.085, -1.55),
    new THREE.Vector3(2.9, 0.085, 1.55),
  ]);
  const redString = new THREE.Mesh(
    new THREE.TubeGeometry(stringCurve, 36, 0.012, 8, false),
    redPinMat
  );
  group.add(redString);

  // Vintage Emerald-Glass Brass Banker's Desk Lamp
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-3.45, 0.02, -1.75);
  lampGroup.rotation.y = 0.55;

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.44, 0.11, 32),
    brassRimMat
  );
  lampBase.position.y = 0.055;
  lampBase.castShadow = true;
  lampGroup.add(lampBase);

  const lampCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.024, 10, 28),
    brassRimMat
  );
  lampCollar.rotation.x = Math.PI / 2;
  lampCollar.position.y = 0.11;
  lampGroup.add(lampCollar);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.1, 0),
    new THREE.Vector3(0, 0.85, -0.14),
    new THREE.Vector3(0, 1.48, -0.06),
    new THREE.Vector3(0, 1.62, 0.18),
  ]);
  const lampStem = new THREE.Mesh(
    new THREE.TubeGeometry(armCurve, 24, 0.044, 12, false),
    brassRimMat
  );
  lampStem.castShadow = true;
  lampGroup.add(lampStem);

  const lampShadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x059669,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: 0x10b981,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  });
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.46, 0.34, 28, 1, true),
    lampShadeMat
  );
  lampShade.position.set(0, 1.48, 0.2);
  lampShade.rotation.x = 0.38;
  lampShade.castShadow = true;
  lampGroup.add(lampShade);

  const shadeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.185, 0.08, 20),
    brassRimMat
  );
  shadeCap.position.set(0, 1.66, 0.13);
  shadeCap.rotation.x = 0.38;
  lampGroup.add(shadeCap);

  const warmBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    })
  );
  warmBulb.position.set(0, 1.44, 0.21);
  lampGroup.add(warmBulb);

  group.add(lampGroup);

  const lampLight = new THREE.SpotLight(
    0xffe4b5,
    2.6,
    15,
    Math.PI * 0.34,
    0.45,
    1.5
  );
  lampLight.position.set(-3.1, 3.6, -1.35);
  lampLight.target.position.set(0, 0, 0);
  group.add(lampLight);
  group.add(lampLight.target);

  // Crime Scene Perimeter Props
  const tableCrowbar = createProcedural3DCrowbar(1.18);
  tableCrowbar.position.set(3.25, 0.06, -1.62);
  tableCrowbar.rotation.set(0.12, -0.52, 0.05);
  group.add(tableCrowbar);

  const tableMagnifier = createProcedural3DMagnifyingGlass(
    0xd97706,
    0x38bdf8,
    0.95
  );
  tableMagnifier.position.set(-3.2, 0.02, 1.45);
  tableMagnifier.rotation.y = 0.65;
  group.add(tableMagnifier);

  [-2.45, 0, 2.45].forEach((mx, idx) => {
    const tent = createNumberedEvidenceTent(idx + 1);
    tent.position.set(mx, 0.032, -1.52);
    tent.rotation.y = idx === 0 ? 0.18 : idx === 2 ? -0.18 : 0;
    group.add(tent);
  });

  return {
    group,
    lampLight,
    lampShadeMat,
    tableCrowbar,
    tableMagnifier,
  };
}
