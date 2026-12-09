import * as THREE from 'three';
import { SabToolType, getSabCardDef } from '../../../../data/saboteurCards';
import { SabPlacedTile } from '../../../../utils/saboteurEngine';
import {
  createProcedural3DGoldVault,
  createProcedural3DGoldenKey,
  createProcedural3DJailCage,
  createProcedural3DMagnifierMap,
  createProcedural3DMinecart,
  createProcedural3DMinerHelmet,
  createProcedural3DMinerLantern,
  createProcedural3DPickaxe,
  createProcedural3DRockfallPile,
} from './saboteurProps';
import { create3DMineTileBlock } from './saboteurMineTiles';

function createSingleTool3D(
  tool: SabToolType,
  broken: boolean,
  scale = 1
): THREE.Group {
  if (tool === 'pickaxe') return createProcedural3DPickaxe(broken, scale);
  if (tool === 'lantern') return createProcedural3DMinerLantern(broken, scale);
  const cart = createProcedural3DMinecart(!broken, scale);
  if (broken) {
    cart.rotation.z = 0.28;
    cart.position.y = 0.06;
  }
  return cart;
}

/**
 * Builds a procedural 3D preview model for ANY Saboteur 2 card (Path or Action)
 * for mobile hand previews and long-press card inspection.
 */
export function create3DModelForSabCard(
  cardId: string,
  rotated = false,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const def = getSabCardDef(cardId);

  if (!def) {
    group.add(createProcedural3DPickaxe(false, scale));
    return group;
  }

  if (def.kind === 'path') {
    const dummyTile: SabPlacedTile = {
      x: 0,
      y: 0,
      cardId,
      rotated,
    };
    const tileBlock = create3DMineTileBlock(dummyTile, {
      tileSize: 1.05,
      isTorchConnected: true,
      isHighlighted: false,
    });
    tileBlock.scale.setScalar(scale);
    group.add(tileBlock);
    return group;
  }

  switch (def.actionType) {
    case 'break_tool': {
      const tool = def.tools?.[0] || 'pickaxe';
      const model = createSingleTool3D(tool, true, 1.05 * scale);
      group.add(model);

      const crackRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.42 * scale, 0.024 * scale, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 0.8,
        })
      );
      crackRing.rotation.x = Math.PI / 2;
      crackRing.position.y = 0.02;
      group.add(crackRing);
      break;
    }

    case 'fix_tool': {
      const tools =
        def.tools && def.tools.length > 0
          ? def.tools
          : ['pickaxe' as SabToolType];
      if (tools.length === 1) {
        group.add(createSingleTool3D(tools[0], false, 1.05 * scale));
      } else {
        const left = createSingleTool3D(tools[0], false, 0.8 * scale);
        left.position.set(-0.28 * scale, 0, 0);
        group.add(left);
        const right = createSingleTool3D(tools[1], false, 0.8 * scale);
        right.position.set(0.28 * scale, 0, 0);
        group.add(right);
      }

      const healRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.46 * scale, 0.024 * scale, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.78,
        })
      );
      healRing.rotation.x = Math.PI / 2;
      healRing.position.y = 0.02;
      group.add(healRing);
      break;
    }

    case 'jail':
      group.add(createProcedural3DJailCage(1.1 * scale));
      break;

    case 'free_jail':
      group.add(createProcedural3DGoldenKey(1.15 * scale));
      break;

    case 'rockfall':
      group.add(createProcedural3DRockfallPile(1.22 * scale));
      break;

    case 'map':
      group.add(createProcedural3DMagnifierMap(true, 1.15 * scale));
      break;

    case 'inspect':
      group.add(createProcedural3DMagnifierMap(false, 1.15 * scale));
      break;

    case 'theft': {
      group.add(createProcedural3DGoldVault(1.12 * scale));
      const thiefRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.45 * scale, 0.026 * scale, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.8,
        })
      );
      thiefRing.rotation.x = Math.PI / 2;
      thiefRing.position.y = 0.02;
      group.add(thiefRing);
      break;
    }

    case 'hands_off': {
      const vault = createProcedural3DGoldVault(0.95 * scale);
      vault.position.z = -0.06 * scale;
      group.add(vault);

      const shieldMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.85,
      });
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.22 * scale,
          0.16 * scale,
          0.05 * scale,
          6
        ),
        shieldMat
      );
      shield.rotation.x = Math.PI / 2;
      shield.position.set(0, 0.25 * scale, 0.26 * scale);
      group.add(shield);
      break;
    }

    case 'swap_hats': {
      const blueHat = createProcedural3DMinerHelmet(0x2563eb, 0.88 * scale);
      blueHat.position.set(-0.24 * scale, 0.04, 0.05);
      blueHat.rotation.y = 0.45;
      group.add(blueHat);

      const greenHat = createProcedural3DMinerHelmet(0x10b981, 0.88 * scale);
      greenHat.position.set(0.24 * scale, 0.04, -0.05);
      greenHat.rotation.y = -0.45;
      group.add(greenHat);
      break;
    }

    case 'swap_hands': {
      const cardMatA = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.3,
        metalness: 0.45,
      });
      const cardMatB = new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        roughness: 0.3,
        metalness: 0.45,
      });
      const cardGeo = new THREE.BoxGeometry(
        0.32 * scale,
        0.44 * scale,
        0.03 * scale
      );
      const cA = new THREE.Mesh(cardGeo, cardMatA);
      cA.position.set(-0.18 * scale, 0.28 * scale, 0.06 * scale);
      cA.rotation.set(-0.12, 0.25, 0.18);
      group.add(cA);

      const cB = new THREE.Mesh(cardGeo, cardMatB);
      cB.position.set(0.18 * scale, 0.28 * scale, -0.06 * scale);
      cB.rotation.set(0.12, -0.25, -0.18);
      group.add(cB);
      break;
    }
  }

  return group;
}
