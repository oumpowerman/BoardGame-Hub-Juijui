import * as THREE from 'three';
import { createCardBackTexture } from './heroTabletopTextures';
import { buildBoardgameHubPhone } from './heroTabletopPhoneModel';
import {
  buildBoardGameBox,
  buildGameToken,
  buildMiniHourglass,
  buildPlayingCard,
  buildPlaymatStage,
  buildRoundedDie,
  buildWoodenPawn,
} from './heroTabletopProps';

export type PropMotionMode = 'upright' | 'free';

export interface TabletopMorphProp {
  id: string;
  group: THREE.Group;
  motionMode: PropMotionMode;
  collisionRadius: number;
  mass: number;
  orbitRadius: number;
  orbitAngle: number;
  hoverY: number;
  spinSpeed: THREE.Vector3;
  baseTilt: THREE.Euler;
  orbitSign: number;
  // Live physics simulation state
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  rot: THREE.Vector3;
  currentScale: number;
}

export interface HeroTabletop3DWorld {
  stageGroup: THREE.Group;
  playmat: THREE.Group;
  playmatTopY: number;
  props: TabletopMorphProp[];
  phoneGroup: THREE.Group;
  fusionRing: THREE.Mesh;
  fusionHalo: THREE.Mesh;
  sparkPoints: THREE.Points;
  sparkBasePositions: Float32Array;
}

export function createHeroTabletop3DWorld(
  maxAnisotropy: number
): HeroTabletop3DWorld {
  const stageGroup = new THREE.Group();
  const playmat = buildPlaymatStage(maxAnisotropy);
  const playmatCenterY = -0.88;
  const playmatTopY = playmatCenterY + 0.04; // top felt surface Y = -0.84
  playmat.position.y = playmatCenterY;
  stageGroup.add(playmat);

  const props: TabletopMorphProp[] = [];
  const cardBackTexture = createCardBackTexture(maxAnisotropy);

  const registerProp = (options: {
    id: string;
    group: THREE.Group;
    motionMode: PropMotionMode;
    collisionRadius: number;
    mass: number;
    orbitRadius: number;
    orbitAngle: number;
    hoverY: number;
    spinSpeed: THREE.Vector3;
    baseTilt: THREE.Euler;
    orbitSign?: number;
  }) => {
    const startX = Math.cos(options.orbitAngle) * options.orbitRadius;
    const startZ = Math.sin(options.orbitAngle) * options.orbitRadius;
    const pos = new THREE.Vector3(startX, options.hoverY, startZ);
    const rot = new THREE.Vector3(
      options.baseTilt.x,
      options.baseTilt.y,
      options.baseTilt.z
    );

    options.group.position.copy(pos);
    options.group.rotation.set(rot.x, rot.y, rot.z);
    stageGroup.add(options.group);

    props.push({
      id: options.id,
      group: options.group,
      motionMode: options.motionMode,
      collisionRadius: options.collisionRadius,
      mass: options.mass,
      orbitRadius: options.orbitRadius,
      orbitAngle: options.orbitAngle,
      hoverY: options.hoverY,
      spinSpeed: options.spinSpeed,
      baseTilt: options.baseTilt,
      orbitSign: options.orbitSign ?? 1,
      pos,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      rot,
      currentScale: 1,
    });
  };

  // =========================================================================
  // TIER 1 (Lower Float: y = -0.22 to -0.14): 3 Upright Boardgame Boxes (120° apart)
  // Box half-height ~0.14 + air gap => well above playmatTopY (-0.84)
  // =========================================================================
  registerProp({
    id: 'box-avalon',
    group: buildBoardGameBox({
      title: 'AVALON',
      subtitle: 'หักเหลี่ยมสภาอัศวิน',
      baseHex: '#1E3A8A',
      deepHex: '#0F172A',
      accentHex: '#FBBF24',
      emblem: 'crown',
      size: [0.88, 0.25, 0.88],
      maxAnisotropy,
    }),
    motionMode: 'upright',
    collisionRadius: 0.56,
    mass: 2.6,
    orbitRadius: 1.18,
    orbitAngle: 0.15,
    hoverY: -0.22,
    spinSpeed: new THREE.Vector3(0, 0.34, 0),
    baseTilt: new THREE.Euler(0.14, 0.32, -0.06),
  });

  registerProp({
    id: 'box-outbreak',
    group: buildBoardGameBox({
      title: 'OUTBREAK',
      subtitle: 'เขตกักกันซอมบี้',
      baseHex: '#065F46',
      deepHex: '#022C22',
      accentHex: '#34D399',
      emblem: 'biohazard',
      size: [0.84, 0.24, 0.74],
      maxAnisotropy,
    }),
    motionMode: 'upright',
    collisionRadius: 0.54,
    mass: 2.4,
    orbitRadius: 1.22,
    orbitAngle: 2.25,
    hoverY: -0.15,
    spinSpeed: new THREE.Vector3(0, 0.38, 0),
    baseTilt: new THREE.Euler(0.12, -0.35, 0.07),
  });

  registerProp({
    id: 'box-detective',
    group: buildBoardGameBox({
      title: 'MYSTERY',
      subtitle: 'สืบสวนไขคดีลับ',
      baseHex: '#92400E',
      deepHex: '#451A03',
      accentHex: '#FDE68A',
      emblem: 'magnifying',
      size: [0.8, 0.23, 0.8],
      maxAnisotropy,
    }),
    motionMode: 'upright',
    collisionRadius: 0.52,
    mass: 2.3,
    orbitRadius: 1.16,
    orbitAngle: 4.35,
    hoverY: -0.18,
    spinSpeed: new THREE.Vector3(0, -0.32, 0),
    baseTilt: new THREE.Euler(0.15, 0.18, 0.05),
  });

  // =========================================================================
  // TIER 2 (Middle Float: y = 0.24 to 0.38): Upright Pawns, Hourglass & Tokens
  // Placed in angular gaps between boxes so nothing collides statically
  // =========================================================================
  registerProp({
    id: 'pawn-crimson',
    group: buildWoodenPawn(0xdc2626),
    motionMode: 'upright',
    collisionRadius: 0.31,
    mass: 1.1,
    orbitRadius: 0.78,
    orbitAngle: 1.15,
    hoverY: 0.12,
    spinSpeed: new THREE.Vector3(0, 0.55, 0),
    baseTilt: new THREE.Euler(0.06, 0, -0.04),
  });

  registerProp({
    id: 'pawn-emerald',
    group: buildWoodenPawn(0x059669),
    motionMode: 'upright',
    collisionRadius: 0.31,
    mass: 1.1,
    orbitRadius: 0.82,
    orbitAngle: 3.25,
    hoverY: 0.14,
    spinSpeed: new THREE.Vector3(0, 0.5, 0),
    baseTilt: new THREE.Euler(-0.05, 0.2, 0.06),
  });

  registerProp({
    id: 'pawn-cobalt',
    group: buildWoodenPawn(0x2563eb),
    motionMode: 'upright',
    collisionRadius: 0.31,
    mass: 1.1,
    orbitRadius: 0.8,
    orbitAngle: 5.35,
    hoverY: 0.1,
    spinSpeed: new THREE.Vector3(0, -0.48, 0),
    baseTilt: new THREE.Euler(0.05, 0.4, -0.05),
  });

  registerProp({
    id: 'hourglass-timer',
    group: buildMiniHourglass(),
    motionMode: 'upright',
    collisionRadius: 0.32,
    mass: 1.25,
    orbitRadius: 1.38,
    orbitAngle: 3.3,
    hoverY: 0.22,
    spinSpeed: new THREE.Vector3(0, 0.62, 0),
    baseTilt: new THREE.Euler(0.08, 0.2, -0.06),
  });

  registerProp({
    id: 'token-gold-1',
    group: buildGameToken(0xf59e0b, 0x92400e),
    motionMode: 'free',
    collisionRadius: 0.25,
    mass: 0.85,
    orbitRadius: 1.44,
    orbitAngle: 1.18,
    hoverY: 0.2,
    spinSpeed: new THREE.Vector3(0.35, 0.9, 0.28),
    baseTilt: new THREE.Euler(0.35, 0.2, 0.2),
    orbitSign: -1,
  });

  registerProp({
    id: 'token-gold-2',
    group: buildGameToken(0xd97706, 0xfffbeb),
    motionMode: 'free',
    collisionRadius: 0.25,
    mass: 0.85,
    orbitRadius: 1.42,
    orbitAngle: 5.32,
    hoverY: 0.24,
    spinSpeed: new THREE.Vector3(-0.32, 0.82, 0.35),
    baseTilt: new THREE.Euler(0.45, -0.2, -0.15),
    orbitSign: -1,
  });

  // =========================================================================
  // TIER 3 (Upper Float: y = 0.62 to 0.86): 4 Playing Cards + 2 Dice
  // Free-spinning upper orbit well clear of boxes & pawns
  // =========================================================================
  registerProp({
    id: 'die-ivory',
    group: buildRoundedDie(0.33, '#FFFDF7', '#1E293B', maxAnisotropy),
    motionMode: 'free',
    collisionRadius: 0.28,
    mass: 0.75,
    orbitRadius: 0.74,
    orbitAngle: 0.55,
    hoverY: 0.68,
    spinSpeed: new THREE.Vector3(0.85, 1.1, 0.6),
    baseTilt: new THREE.Euler(0.4, 0.2, 0.3),
    orbitSign: -1,
  });

  registerProp({
    id: 'die-amber',
    group: buildRoundedDie(0.3, '#FDE68A', '#78350F', maxAnisotropy),
    motionMode: 'free',
    collisionRadius: 0.26,
    mass: 0.7,
    orbitRadius: 0.84,
    orbitAngle: 3.7,
    hoverY: 0.76,
    spinSpeed: new THREE.Vector3(-0.95, 0.82, 0.78),
    baseTilt: new THREE.Euler(0.2, 0.6, 0.5),
    orbitSign: -1,
  });

  registerProp({
    id: 'card-spade',
    group: buildPlayingCard({
      suit: 'spade',
      rank: 'A',
      accentHex: '#0F172A',
      backTexture: cardBackTexture,
      maxAnisotropy,
    }),
    motionMode: 'free',
    collisionRadius: 0.44,
    mass: 0.65,
    orbitRadius: 1.15,
    orbitAngle: 5.75,
    hoverY: 0.72,
    spinSpeed: new THREE.Vector3(0.16, 0.55, 0.2),
    baseTilt: new THREE.Euler(-0.22, 0.45, -0.18),
  });

  registerProp({
    id: 'card-heart',
    group: buildPlayingCard({
      suit: 'heart',
      rank: 'K',
      accentHex: '#B91C1C',
      backTexture: cardBackTexture,
      maxAnisotropy,
    }),
    motionMode: 'free',
    collisionRadius: 0.44,
    mass: 0.65,
    orbitRadius: 1.18,
    orbitAngle: 1.68,
    hoverY: 0.84,
    spinSpeed: new THREE.Vector3(-0.14, 0.52, 0.18),
    baseTilt: new THREE.Euler(-0.16, 0.25, 0.08),
  });

  registerProp({
    id: 'card-diamond',
    group: buildPlayingCard({
      suit: 'diamond',
      rank: 'Q',
      accentHex: '#B45309',
      backTexture: cardBackTexture,
      maxAnisotropy,
    }),
    motionMode: 'free',
    collisionRadius: 0.44,
    mass: 0.65,
    orbitRadius: 1.12,
    orbitAngle: 2.9,
    hoverY: 0.64,
    spinSpeed: new THREE.Vector3(0.2, -0.44, -0.15),
    baseTilt: new THREE.Euler(0.18, -0.35, 0.22),
  });

  registerProp({
    id: 'card-club',
    group: buildPlayingCard({
      suit: 'club',
      rank: 'J',
      accentHex: '#1E293B',
      backTexture: cardBackTexture,
      maxAnisotropy,
    }),
    motionMode: 'free',
    collisionRadius: 0.44,
    mass: 0.65,
    orbitRadius: 1.14,
    orbitAngle: 4.55,
    hoverY: 0.8,
    spinSpeed: new THREE.Vector3(-0.14, 0.48, -0.16),
    baseTilt: new THREE.Euler(0.14, 0.5, 0.12),
  });

  // Hero "Boardgame ฮับ" 3D Smartphone
  const phoneGroup = buildBoardgameHubPhone(maxAnisotropy);
  phoneGroup.scale.setScalar(0.001);
  phoneGroup.visible = false;
  stageGroup.add(phoneGroup);

  // Golden orbital ring during phone reveal
  const fusionRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.32, 0.024, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.85,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  fusionRing.visible = false;
  stageGroup.add(fusionRing);

  // Warm golden fusion burst core
  const fusionHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  fusionHalo.visible = false;
  stageGroup.add(fusionHalo);

  // Golden convergence spark motes
  const sparkCount = 56;
  const positions = new Float32Array(sparkCount * 3);
  const sparkBasePositions = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const angle = (i / sparkCount) * Math.PI * 2 * 3;
    const radius = 0.48 + (i % 7) * 0.2;
    const y = ((i % 9) - 4) * 0.18;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    sparkBasePositions[i * 3] = x;
    sparkBasePositions[i * 3 + 1] = y;
    sparkBasePositions[i * 3 + 2] = z;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xd97706,
    size: 0.08,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  stageGroup.add(sparkPoints);

  return {
    stageGroup,
    playmat,
    playmatTopY,
    props,
    phoneGroup,
    fusionRing,
    fusionHalo,
    sparkPoints,
    sparkBasePositions,
  };
}
