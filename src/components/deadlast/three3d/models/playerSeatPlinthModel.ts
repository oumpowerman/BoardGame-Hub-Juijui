import * as THREE from 'three';
import { FirestorePlayer } from '../../../../firebase/tableService';
import { getDeadLastColorMeta } from '../../../../data/deadLastData';
import { disposeObjectTree } from '../../../../utils/three3d/rendererCore';
import { PlayerSeat3DHandle, SeatPlinthBuildOptions } from './types';
import { createSeatNameplateTexture, createVoteCardTextures } from './seatTextures';

/**
 * Builds a complete composite 3D Player Seat Plinth around the perimeter of the heist table
 */
export function create3DPlayerSeatPlinth(
  player: FirestorePlayer,
  options: SeatPlinthBuildOptions
): PlayerSeat3DHandle {
  const {
    seatIndex,
    x,
    z,
    facingYaw,
    seatScale,
    score,
    targetScore,
    isAlive,
    hasLockedVote,
    isRevealingVotes,
    votedTargetPlayer,
    votedAmbush,
    incomingVoteCount,
    isTopTarget,
    isAmbushSurvivor,
    eliminationLabelTh,
    roundGainPts,
    isGrandChampion,
    cardFlipDelay,
    impactBeatDelay,
    maxAnisotropy,
  } = options;

  const col = getDeadLastColorMeta(player.dlColorId);
  const root = new THREE.Group();
  const basePos = new THREE.Vector3(x, 0, z);
  root.position.copy(basePos);
  root.rotation.y = facingYaw;
  root.scale.setScalar(seatScale);

  // Outward radial unit vector for subtle Beat-3 impact recoil when targeted
  const radialLen = Math.max(Math.hypot(x, z), 0.001);
  const recoilDir = new THREE.Vector2(x / radialLen, z / radialLen);

  // 1. Heavy Beveled Slate-Gunmetal Seat Plinth Base
  const plinthMat = new THREE.MeshStandardMaterial({
    color: isAlive ? 0x1d1b29 : 0x111017,
    roughness: 0.38,
    metalness: 0.72,
  });
  const baseCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.66, 0.1, 24),
    plinthMat
  );
  baseCylinder.position.y = 0.05;
  baseCylinder.castShadow = true;
  baseCylinder.receiveShadow = true;
  root.add(baseCylinder);

  // 2. Player Color Emblem Ring + Dynamic Status Halo
  const colorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(col.hex),
    roughness: 0.26,
    metalness: 0.65,
    emissive: new THREE.Color(col.hex),
    emissiveIntensity: isAlive ? 0.35 : 0.06,
  });
  const colorCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.54, 0.04, 24),
    colorMat
  );
  colorCap.position.y = 0.11;
  root.add(colorCap);

  const statusColorHex = isGrandChampion
    ? 0xfbbf24
    : isAmbushSurvivor
    ? 0xc084fc
    : isTopTarget || Boolean(eliminationLabelTh)
    ? 0xf43f5e
    : hasLockedVote
    ? 0x34d399
    : isAlive
    ? 0xf59e0b
    : 0x3f3f46;

  const statusRingMat = new THREE.MeshStandardMaterial({
    color: statusColorHex,
    emissive: statusColorHex,
    emissiveIntensity:
      isGrandChampion || isAmbushSurvivor || isTopTarget
        ? 1.35
        : hasLockedVote
        ? 0.9
        : 0.35,
    roughness: 0.25,
    metalness: 0.7,
  });
  const statusHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.028, 12, 32),
    statusRingMat
  );
  statusHalo.rotation.x = Math.PI / 2;
  statusHalo.position.y = 0.03;
  root.add(statusHalo);

  // 3. Raised Angled 3D Nameplate Stand facing the center / camera
  let statusText = '⏳ กำลังเจรจา...';
  let statusHex = '#fcd34d';
  if (isGrandChampion) {
    statusText = '👑 แชมป์ปล้นทองคำ!';
    statusHex = '#fde047';
  } else if (roundGainPts > 0) {
    statusText = `✨ รับทอง +${roundGainPts}★`;
    statusHex = '#34d399';
  } else if (isAmbushSurvivor) {
    statusText = '⚡ ซุ่มโจมตีสวนกลับ!';
    statusHex = '#d8b4fe';
  } else if (eliminationLabelTh) {
    statusText = `💀 ${eliminationLabelTh}`;
    statusHex = '#fb7185';
  } else if (isRevealingVotes && incomingVoteCount > 0) {
    statusText = `🎯 ถูกเล็ง ${incomingVoteCount} โหวต`;
    statusHex = isTopTarget ? '#fb7185' : '#fcd34d';
  } else if (!isAlive) {
    statusText = '💀 ตกรอบนี้แล้ว';
    statusHex = '#a1a1aa';
  } else if (hasLockedVote) {
    statusText = '✓ ล็อกไพ่โหวตแล้ว';
    statusHex = '#6ee7b7';
  }

  const nameplateTex = createSeatNameplateTexture({
    playerName: player.name,
    colorNameTh: col.nameTh,
    colorSymbol: col.symbol,
    colorHex: col.hex,
    score,
    targetScore,
    statusText,
    statusHex,
    isAlive,
    maxAnisotropy,
  });

  const plateFrameMat = new THREE.MeshStandardMaterial({
    color: 0x201d2b,
    roughness: 0.36,
    metalness: 0.76,
  });
  const plateFaceMat = new THREE.MeshStandardMaterial({
    map: nameplateTex,
    roughness: 0.26,
    metalness: 0.15,
    emissive: 0xffffff,
    emissiveMap: nameplateTex,
    emissiveIntensity: isAlive ? 0.34 : 0.15,
  });
  const nameplateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.5, 0.06),
    [
      plateFrameMat,
      plateFrameMat,
      plateFrameMat,
      plateFrameMat,
      plateFaceMat,
      plateFaceMat,
    ]
  );
  nameplateMesh.position.set(0, 0.36, -0.08);
  nameplateMesh.rotation.x = -0.34;
  nameplateMesh.castShadow = true;
  root.add(nameplateMesh);

  // 4. Mini 3D Gold Bullion Trophy Stack on the right side of the seat plinth
  const barStackCount =
    score > 0 ? Math.min(Math.max(Math.ceil(score / 4), 1), 6) : 0;
  if (barStackCount > 0) {
    const miniGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      roughness: 0.18,
      metalness: 0.94,
    });
    const miniBarGeo = new THREE.BoxGeometry(0.24, 0.045, 0.14);
    for (let b = 0; b < barStackCount; b += 1) {
      const miniBar = new THREE.Mesh(miniBarGeo, miniGoldMat);
      miniBar.position.set(0.46, 0.14 + b * 0.048, 0.22);
      miniBar.rotation.y = (b % 2 === 0 ? 1 : -1) * 0.15;
      miniBar.castShadow = true;
      root.add(miniBar);
    }
  }

  // 5. Hinged 3D Vote Card resting on the table in front of the seat (+Z in local space points toward center (0,0,0))
  const cardPivot = new THREE.Group();
  const cardBaseZ = 0.78;
  const cardTargetZ =
    hasLockedVote || isRevealingVotes ? 0.94 : cardBaseZ;
  cardPivot.position.set(0, 0.04, cardBaseZ);

  const { frontTex, backTex } = createVoteCardTextures({
    voterColorHex: col.hex,
    voterSymbol: col.symbol,
    hasLockedVote,
    votedTargetPlayer,
    votedAmbush,
    maxAnisotropy,
  });

  const cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xf5b82e,
    roughness: 0.28,
    metalness: 0.85,
  });
  const voteCardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.026, 0.64),
    [
      cardEdgeMat,
      cardEdgeMat,
      new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.28,
        metalness: 0.15,
      }),
      new THREE.MeshStandardMaterial({
        map: backTex,
        roughness: 0.28,
        metalness: 0.15,
      }),
      cardEdgeMat,
      cardEdgeMat,
    ]
  );
  voteCardMesh.castShadow = true;
  voteCardMesh.receiveShadow = true;
  cardPivot.add(voteCardMesh);

  // Hide card if player was already dead before this vote turn
  const showVoteCard =
    isAlive || Boolean(votedTargetPlayer) || votedAmbush || Boolean(eliminationLabelTh);
  cardPivot.visible = showVoteCard;

  // Start face-down (Math.PI) so Beat 1 flips it smoothly to 0
  const shouldFlipUp =
    isRevealingVotes && (Boolean(votedTargetPlayer) || votedAmbush);
  cardPivot.rotation.z = Math.PI;
  root.add(cardPivot);

  // 6. Floating 3D Target Crosshair Ring above the seat (activates on Beat 3 when targeted)
  const crosshairGroup = new THREE.Group();
  crosshairGroup.position.set(0, 0.74, 0);
  crosshairGroup.visible = false;

  const crosshairMat = new THREE.MeshBasicMaterial({
    color: isAmbushSurvivor ? 0xc084fc : 0xf43f5e,
  });
  const outerTargetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.025, 10, 32),
    crosshairMat
  );
  outerTargetRing.rotation.x = Math.PI / 2;
  crosshairGroup.add(outerTargetRing);

  const tickGeo = new THREE.BoxGeometry(0.04, 0.03, 0.16);
  for (let t = 0; t < 4; t += 1) {
    const a = (t / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, crosshairMat);
    tick.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38);
    tick.rotation.y = -a;
    crosshairGroup.add(tick);
  }
  root.add(crosshairGroup);

  // 7. Invisible Raycast Hit Proxy for effortless tap-to-inspect on tablet/mobile
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.9, 1.55),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0.4, 0.25);
  hitProxy.userData = {
    interactiveType: 'dl_seat_plinth',
    playerId: player.id,
  };
  root.add(hitProxy);

  // Pre-compute world coordinates for laser beam origin & target impact
  const dirToCenterX = -Math.sin(facingYaw);
  const dirToCenterZ = -Math.cos(facingYaw);
  const cardWorldDist = 0.92 * seatScale;
  const cardOriginWorld = new THREE.Vector3(
    x - dirToCenterX * cardWorldDist,
    0.11,
    z - dirToCenterZ * cardWorldDist
  );
  const plinthTargetWorld = new THREE.Vector3(x, 0.16, z);

  return {
    playerId: player.id,
    seatIndex,
    root,
    cardPivot,
    cardBaseZ,
    cardTargetZ,
    cardTargetFlipZ: shouldFlipUp ? 0 : Math.PI,
    cardFlipDelay,
    impactBeatDelay,
    isTopTarget,
    isEliminatedThisTurn: Boolean(eliminationLabelTh),
    isAmbushSurvivor,
    isGrandChampion,
    basePos,
    recoilDir,
    cardOriginWorld,
    plinthTargetWorld,
    crosshairGroup,
    statusRingMat,
    disposeSeat: () => disposeObjectTree(root),
  };
}
