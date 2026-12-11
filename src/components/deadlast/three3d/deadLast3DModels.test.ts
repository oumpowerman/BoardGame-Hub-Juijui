import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FirestorePlayer } from '../../../firebase/tableService';
import { disposeObjectTree } from '../../../utils/three3d/rendererCore';
import {
  create3DGoldBullionBar,
  create3DLaserBeamAssembly,
  create3DPlayerSeatPlinth,
  create3DShowdownClashCard,
  createHeistVaultTableStage,
} from './deadLast3DModels';

function countMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      count += 1;
    }
  });
  return count;
}

function createMockCanvasContext(drawnTexts?: string[]) {
  const gradient = {
    addColorStop: () => {},
  };
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    closePath: () => {},
    arc: () => {},
    stroke: () => {},
    fill: () => {},
    setLineDash: () => {},
    measureText: (text: string) => ({ width: text.length * 24 }),
    fillText: (text: string) => {
      drawnTexts?.push(text);
    },
  };
}

function makeMockPlayer(overrides: Partial<FirestorePlayer> = {}): FirestorePlayer {
  return {
    id: overrides.id ?? 'p1',
    name: overrides.name ?? 'Agent Gold',
    isHost: overrides.isHost ?? false,
    isReady: overrides.isReady ?? true,
    dlColorId: overrides.dlColorId ?? 'ruby',
    ...overrides,
  } as FirestorePlayer;
}

describe('Dead Last 3D Models Modular Builders & Disposal', () => {
  const originalDocument = (globalThis as { document?: unknown }).document;

  const drawnTexts: string[] = [];

  before(() => {
    (globalThis as { document?: unknown }).document = {
      createElement: (tag: string) => {
        if (tag === 'canvas') {
          return {
            width: 0,
            height: 0,
            getContext: () => createMockCanvasContext(drawnTexts),
          };
        }
        return {};
      },
    };
  });

  after(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = originalDocument;
    }
  });

  it('builds the Heist Vault Table Stage and disposes old plaque texture on update', () => {
    const stage = createHeistVaultTableStage(4);
    assert.ok(countMeshes(stage.group) >= 30);
    assert.equal(stage.vaultGearRing.children.length, 13);

    const plaqueMaterials = stage.vaultPlaqueMesh.material as THREE.MeshStandardMaterial[];
    const initialMap = plaqueMaterials[4].map;
    assert.ok(initialMap instanceof THREE.CanvasTexture);

    let disposedOld = false;
    const origDispose = initialMap.dispose.bind(initialMap);
    initialMap.dispose = () => {
      disposedOld = true;
      origDispose();
    };

    stage.updateVaultPlaque('ROUND 2', 'GOLD POT 18★', '#34d399', 4);
    assert.equal(disposedOld, true);
    assert.notEqual(plaqueMaterials[4].map, initialMap);

    // Calling with identical parameters should be a no-op
    const updatedMap = plaqueMaterials[4].map;
    stage.updateVaultPlaque('ROUND 2', 'GOLD POT 18★', '#34d399', 4);
    assert.equal(plaqueMaterials[4].map, updatedMap);

    disposeObjectTree(stage.group);
  });

  it('builds 3D Gold Bullion Bars and Final-2 Showdown Clash Cards cleanly', () => {
    const bar = create3DGoldBullionBar({
      value: 5,
      index: 2,
      totalBars: 6,
      isRevealed: true,
      maxAnisotropy: 4,
    });
    assert.equal(countMeshes(bar.ingotPivot), 4);
    assert.equal(bar.isRevealed, true);
    bar.disposeBar();

    const finalist = makeMockPlayer({ id: 'p2', name: 'Shadow', dlColorId: 'emerald' });
    const card = create3DShowdownClashCard({
      player: finalist,
      choice: 'steal',
      isRevealed: true,
      isSubmitted: true,
      side: 'left',
      payoutPts: 12,
      maxAnisotropy: 4,
    });
    assert.equal(countMeshes(card.cardPivot), 1);
    assert.equal(card.targetFlipZ, 0);
    card.disposeCard();
  });

  it('builds 3D Player Seat Plinths with hit proxy, mini gold stack, and vote card', () => {
    const voter = makeMockPlayer({ id: 'p1', name: 'Viper', dlColorId: 'cobalt' });
    const target = makeMockPlayer({ id: 'p3', name: 'Rook', dlColorId: 'amber' });

    const seat = create3DPlayerSeatPlinth(voter, {
      seatIndex: 0,
      x: 0,
      z: 3.6,
      facingYaw: Math.PI,
      seatScale: 1,
      score: 10,
      targetScore: 25,
      isAlive: true,
      hasLockedVote: true,
      isRevealingVotes: true,
      votedTargetPlayer: target,
      votedAmbush: false,
      incomingVoteCount: 2,
      isTopTarget: true,
      isAmbushSurvivor: false,
      eliminationLabelTh: null,
      roundGainPts: 0,
      isGrandChampion: false,
      cardFlipDelay: 0.2,
      impactBeatDelay: 0.6,
      maxAnisotropy: 4,
    });

    assert.ok(countMeshes(seat.root) >= 12);
    assert.ok(seat.nameplateSprite instanceof THREE.Sprite);
    assert.equal(seat.isAlive, true);
    assert.equal(seat.root.position.y, 0);
    assert.equal(seat.cardTargetFlipZ, 0);
    assert.equal(seat.isTopTarget, true);

    let foundHitProxy = false;
    seat.root.traverse((obj) => {
      if (obj.userData?.interactiveType === 'dl_seat_plinth') {
        foundHitProxy = obj.userData.playerId === 'p1';
      }
    });
    assert.equal(foundHitProxy, true);
    seat.disposeSeat();
  });

  it('powers down eliminated 3D seat plinths (dark matte, sunken Y, zero halo glow, OUT stamp)', () => {
    drawnTexts.length = 0;
    const deadPlayer = makeMockPlayer({ id: 'p4', name: 'Ghost', dlColorId: 'red' });
    const deadSeat = create3DPlayerSeatPlinth(deadPlayer, {
      seatIndex: 3,
      x: -2.4,
      z: 2.0,
      facingYaw: 0.8,
      seatScale: 1,
      score: 4,
      targetScore: 15,
      isAlive: false,
      hasLockedVote: false,
      isRevealingVotes: false,
      votedTargetPlayer: null,
      votedAmbush: false,
      incomingVoteCount: 0,
      isTopTarget: false,
      isAmbushSurvivor: false,
      eliminationLabelTh: null,
      roundGainPts: 0,
      isGrandChampion: false,
      cardFlipDelay: 0,
      impactBeatDelay: 0,
      maxAnisotropy: 4,
    });

    assert.equal(deadSeat.isAlive, false);
    assert.ok(deadSeat.root.position.y < 0, 'Eliminated plinth should start sunken');
    assert.equal(deadSeat.statusRingMat.emissiveIntensity, 0);
    assert.equal(deadSeat.cardPivot.visible, false);
    assert.ok(deadSeat.nameplateSprite instanceof THREE.Sprite);
    assert.ok(drawnTexts.includes('OUT'), 'Eliminated billboard should render OUT stamp');
    assert.ok(drawnTexts.some((t) => t.includes('Ghost')));
    deadSeat.disposeSeat();
  });

  it('builds 3D Laser Targeting Beams with core, sheath, and impact ring', () => {
    const beam = create3DLaserBeamAssembly({
      id: 'beam-1',
      fromPos: new THREE.Vector3(0, 0.11, 2.5),
      toPos: new THREE.Vector3(2.2, 0.16, -1.8),
      colorHex: '#38bdf8',
      isTargetHit: true,
      delay: 0.35,
    });

    assert.equal(countMeshes(beam.beamExtendGroup), 2);
    assert.equal(countMeshes(beam.root), 3);
    assert.equal(beam.impactRingMat.opacity, 0);
    beam.disposeBeam();
  });
});
