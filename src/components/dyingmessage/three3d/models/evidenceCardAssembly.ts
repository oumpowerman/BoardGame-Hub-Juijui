import * as THREE from 'three';
import { DyingMessageEvidenceCard } from '../../../../data/dyingMessageCards';
import { disposeObjectTree } from '../../../../utils/three3d/rendererCore';
import { create3DPropForEvidenceCard } from './evidencePropsLifestyle';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let y = startY;

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line, x, y);
      line = words[n];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, y);
}

/**
 * High-DPI CanvasTexture for the 3D Evidence Card face so the Thai title,
 * English subtitle, category badge, and deduction status render crisply on the 3D card mesh.
 */
export function createEvidenceCardCanvasTexture(
  card: DyingMessageEvidenceCard,
  options: {
    indexNumber: number;
    roundNumber: number;
    isEliminatedFake?: boolean;
    isRealTruthRevealed?: boolean;
    tag?: 'likely_real' | 'likely_fake' | null;
    propLabelTh?: string;
  }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;

  let bgFill = '#FFFDF7';
  let borderStroke = '#CBD5E1';
  let headerFill = '#0F172A';
  let statusBannerText = '';
  let statusBannerBg = '#475569';

  if (options.isEliminatedFake) {
    bgFill = '#E2E8F0';
    borderStroke = '#F43F5E';
    headerFill = '#881337';
    statusBannerText = '✗ หมอชันสูตรตัดออก: ใบนี้ปลอม!';
    statusBannerBg = '#E11D48';
  } else if (options.isRealTruthRevealed) {
    bgFill = '#FFFBEB';
    borderStroke = '#F59E0B';
    headerFill = '#78350F';
    statusBannerText = '★ เฉลย: เบาะแสจริงจากผู้ตาย! ★';
    statusBannerBg = '#D97706';
  } else if (options.tag === 'likely_real') {
    bgFill = '#ECFDF5';
    borderStroke = '#10B981';
    headerFill = '#065F46';
    statusBannerText = '✓ นักสืบมาร์ก: น่าจะจริง';
    statusBannerBg = '#059669';
  } else if (options.tag === 'likely_fake') {
    bgFill = '#FFF1F2';
    borderStroke = '#FB7185';
    headerFill = '#9F1239';
    statusBannerText = '✗ นักสืบมาร์ก: น่าจะปลอม';
    statusBannerBg = '#E11D48';
  }

  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 32; x < canvas.width; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 32; y < canvas.height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = borderStroke;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.fillStyle = headerFill;
  ctx.fillRect(24, 24, canvas.width - 48, 66);

  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `EVIDENCE #${options.indexNumber} · คืนที่ ${options.roundNumber}`,
    42,
    65
  );

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(card.categoryLabel, canvas.width - 42, 65);

  const cx = canvas.width / 2;
  const cy = 225;
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 118);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.12)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '40px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(card.emoji, 42, 152);

  if (options.propLabelTh) {
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`🧊 ${options.propLabelTh}`, canvas.width - 42, 145);
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 350);
  ctx.lineTo(canvas.width - 40, 350);
  ctx.stroke();

  ctx.fillStyle = options.isEliminatedFake ? '#64748B' : '#0F172A';
  ctx.font = '900 36px sans-serif';
  ctx.textAlign = 'center';
  wrapCanvasText(ctx, card.titleTh, cx, 405, canvas.width - 84, 44);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 23px sans-serif';
  wrapCanvasText(ctx, card.subtitleTh, cx, 505, canvas.width - 90, 30);

  if (statusBannerText) {
    ctx.fillStyle = statusBannerBg;
    ctx.fillRect(32, canvas.height - 92, canvas.width - 64, 58);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(statusBannerText, cx, canvas.height - 54);
  } else {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(32, canvas.height - 86, canvas.width - 64, 52);
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      '🔍 แตะที่การ์ดหรือโมเดล 3D เพื่อส่องหมุนดู 360°',
      cx,
      canvas.height - 52
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export interface EvidenceCard3DHandle {
  root: THREE.Group;
  cardSlab: THREE.Mesh;
  propHolder: THREE.Group;
  bloodTokenGroup: THREE.Group;
  glowRingMat: THREE.MeshStandardMaterial;
  cardId: string;
  roundNumber: number;
  disposeCard: () => void;
}

/**
 * Builds a complete 3D Extruded Evidence Card slab with printed forensic CanvasTexture face,
 * glowing status rim, floating 3D evidence prop, and floating 3D Blood Finger Pointer Token.
 */
export function create3DEvidenceCardAssembly(
  card: DyingMessageEvidenceCard,
  options: {
    indexNumber: number;
    roundNumber: number;
    isEliminatedFake?: boolean;
    isRealTruthRevealed?: boolean;
    tag?: 'likely_real' | 'likely_fake' | null;
    maxAnisotropy?: number;
  }
): EvidenceCard3DHandle {
  const root = new THREE.Group();

  const { group: propModel, descriptor } = create3DPropForEvidenceCard(
    card,
    0.85
  );

  const faceTexture = createEvidenceCardCanvasTexture(card, {
    ...options,
    propLabelTh: descriptor.labelTh,
  });
  if (options.maxAnisotropy) {
    faceTexture.anisotropy = options.maxAnisotropy;
  }

  const cardWidth = 1.62;
  const cardHeight = 2.16;
  const cardThickness = 0.075;

  const sideMat = new THREE.MeshStandardMaterial({
    color: options.isRealTruthRevealed
      ? 0xf59e0b
      : options.isEliminatedFake
      ? 0xf43f5e
      : options.tag === 'likely_real'
      ? 0x10b981
      : 0x475569,
    roughness: 0.35,
    metalness: 0.4,
  });

  const topFaceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: 0.42,
    metalness: 0.06,
  });

  const backMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    roughness: 0.5,
    metalness: 0.2,
  });

  const slabGeo = new THREE.BoxGeometry(cardWidth, cardThickness, cardHeight);
  const cardSlab = new THREE.Mesh(slabGeo, [
    sideMat,
    sideMat,
    topFaceMat,
    backMat,
    sideMat,
    sideMat,
  ]);
  cardSlab.position.y = cardThickness / 2;
  cardSlab.castShadow = true;
  cardSlab.receiveShadow = true;
  root.add(cardSlab);

  const glowColor = options.isRealTruthRevealed
    ? 0xfbbf24
    : options.isEliminatedFake
    ? 0xf43f5e
    : options.tag === 'likely_real'
    ? 0x10b981
    : 0x38bdf8;

  const glowRingMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.8,
  });

  const pedestalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.018, 12, 36),
    glowRingMat
  );
  pedestalRing.rotation.x = Math.PI / 2;
  pedestalRing.position.set(0, cardThickness + 0.014, -0.34);
  root.add(pedestalRing);

  const pedestalPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.345, 0.355, 0.014, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0b1120,
      roughness: 0.35,
      metalness: 0.55,
    })
  );
  pedestalPad.position.set(0, cardThickness + 0.008, -0.34);
  root.add(pedestalPad);

  const propHolder = new THREE.Group();
  propHolder.position.set(0, cardThickness + 0.08, -0.34);
  propHolder.add(propModel);
  root.add(propHolder);

  const bloodTokenGroup = new THREE.Group();
  bloodTokenGroup.position.set(0.58, cardThickness + 0.14, -0.82);

  const tokenDiscMat = new THREE.MeshPhysicalMaterial({
    color: 0x581c87,
    roughness: 0.2,
    metalness: 0.72,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    emissive: 0x9333ea,
    emissiveIntensity: 0.45,
  });
  const bloodDropMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.1,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.55,
  });

  const tokenBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.05, 24),
    tokenDiscMat
  );
  bloodTokenGroup.add(tokenBase);

  const dropBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 16, 16),
    bloodDropMat
  );
  dropBulb.position.y = 0.095;
  bloodTokenGroup.add(dropBulb);

  const bloodDrop = new THREE.Mesh(
    new THREE.ConeGeometry(0.078, 0.16, 16),
    bloodDropMat
  );
  bloodDrop.position.y = 0.18;
  bloodTokenGroup.add(bloodDrop);

  bloodTokenGroup.visible = !options.isEliminatedFake;
  root.add(bloodTokenGroup);

  // Invisible touch hitbox encompassing card slab + floating 3D prop so iPad taps never miss
  const touchHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(cardWidth + 0.14, 1.12, cardHeight + 0.14),
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
    })
  );
  touchHitbox.position.set(0, 0.56, 0);
  root.add(touchHitbox);

  root.traverse((obj) => {
    obj.userData = {
      interactiveType: 'dm_evidence_card',
      cardId: card.id,
      roundNumber: options.roundNumber,
    };
  });

  const disposeCard = () => {
    disposeObjectTree(root);
  };

  return {
    root,
    cardSlab,
    propHolder,
    bloodTokenGroup,
    glowRingMat,
    cardId: card.id,
    roundNumber: options.roundNumber,
    disposeCard,
  };
}
