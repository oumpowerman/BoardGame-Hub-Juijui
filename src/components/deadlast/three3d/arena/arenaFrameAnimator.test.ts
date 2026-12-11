import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FirestorePlayer, FirestoreRoom } from '../../../../firebase/tableService';
import {
  GoldBullion3DHandle,
  HeistVaultTableStageHandle,
  LaserBeam3DHandle,
  PlayerSeat3DHandle,
  ShowdownCard3DHandle,
} from '../deadLast3DModels';
import { DeadLastOrbitState } from '../useDeadLastOrbitGestures';
import {
  DeadLastArenaSceneContext,
  stepDeadLastArenaFrame,
} from './arenaFrameAnimator';
import {
  buildCenterVaultRenderKey,
  formatTimer,
  resolveVaultPlaqueCopy,
} from './syncVaultCenterStage';
import { buildSeatsRenderKey } from './syncSeatsAndLasers';

function createOrbitState(
  overrides: Partial<DeadLastOrbitState> = {}
): DeadLastOrbitState {
  return {
    targetYaw: 0,
    targetPitch: 0.78,
    targetDistance: 8.4,
    currentYaw: 0,
    currentPitch: 0.78,
    currentDistance: 8.4,
    userInteracted: false,
    ...overrides,
  };
}

function createMockSceneContext(): DeadLastArenaSceneContext {
  const tableStage: HeistVaultTableStageHandle = {
    group: new THREE.Group(),
    vaultGearRing: new THREE.Group(),
    phaseHaloMat: new THREE.MeshStandardMaterial(),
    vaultSpotLight: new THREE.PointLight(),
    ambienceAccentLight: new THREE.PointLight(),
    vaultPlaqueMesh: new THREE.Mesh(),
    updateVaultPlaque: () => {},
  };

  const goldBar: GoldBullion3DHandle = {
    root: new THREE.Group(),
    ingotPivot: new THREE.Group(),
    basePosition: new THREE.Vector3(0, 0.22, 0),
    baseRotationY: 0,
    revealDelay: 0.3,
    isRevealed: true,
    disposeBar: () => {},
  };
  goldBar.ingotPivot.rotation.z = Math.PI;

  const showdownCard: ShowdownCard3DHandle = {
    root: new THREE.Group(),
    cardPivot: new THREE.Group(),
    targetFlipZ: 0,
    revealDelay: 0.25,
    disposeCard: () => {},
  };
  showdownCard.cardPivot.rotation.z = Math.PI;

  const seatA: PlayerSeat3DHandle = {
    playerId: 'p1',
    seatIndex: 0,
    root: new THREE.Group(),
    nameplateSprite: new THREE.Sprite(),
    cardPivot: new THREE.Group(),
    cardBaseZ: 0.4,
    cardTargetZ: 0.7,
    cardTargetFlipZ: 0,
    cardFlipDelay: 0.15,
    impactBeatDelay: 0.65,
    isAlive: false,
    isTopTarget: true,
    isEliminatedThisTurn: true,
    isAmbushSurvivor: false,
    isGrandChampion: false,
    basePos: new THREE.Vector3(2.5, 0, -1.5),
    recoilDir: new THREE.Vector2(1, 0),
    cardOriginWorld: new THREE.Vector3(2.0, 0.11, -1.2),
    plinthTargetWorld: new THREE.Vector3(2.5, 0.16, -1.5),
    crosshairGroup: new THREE.Group(),
    statusRingMat: new THREE.MeshStandardMaterial({ emissiveIntensity: 1.2 }),
    disposeSeat: () => {},
  };
  seatA.cardPivot.rotation.z = Math.PI;
  seatA.crosshairGroup.visible = false;

  const seatB: PlayerSeat3DHandle = {
    playerId: 'p2',
    seatIndex: 1,
    root: new THREE.Group(),
    nameplateSprite: new THREE.Sprite(),
    cardPivot: new THREE.Group(),
    cardBaseZ: 0.4,
    cardTargetZ: 0.4,
    cardTargetFlipZ: Math.PI,
    cardFlipDelay: 0.2,
    impactBeatDelay: 0.65,
    isAlive: true,
    isTopTarget: false,
    isEliminatedThisTurn: false,
    isAmbushSurvivor: false,
    isGrandChampion: false,
    basePos: new THREE.Vector3(-2.5, 0, 1.5),
    recoilDir: new THREE.Vector2(-1, 0),
    cardOriginWorld: new THREE.Vector3(-2.0, 0.11, 1.2),
    plinthTargetWorld: new THREE.Vector3(-2.5, 0.16, 1.5),
    crosshairGroup: new THREE.Group(),
    statusRingMat: new THREE.MeshStandardMaterial({ emissiveIntensity: 0.5 }),
    disposeSeat: () => {},
  };

  const laser: LaserBeam3DHandle = {
    id: 'laser_p2_p1',
    root: new THREE.Group(),
    beamExtendGroup: new THREE.Group(),
    impactRing: new THREE.Mesh(),
    impactRingMat: new THREE.MeshBasicMaterial({ opacity: 0 }),
    delay: 0.36,
    disposeBeam: () => {},
  };
  laser.beamExtendGroup.visible = false;
  laser.impactRing.visible = false;

  return {
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 75),
    renderer: {} as THREE.WebGLRenderer,
    tableStage,
    goldBarsGroup: new THREE.Group(),
    showdownCardsGroup: new THREE.Group(),
    seatsGroup: new THREE.Group(),
    lasersGroup: new THREE.Group(),
    focusSpot: new THREE.PointLight(0xfbbf24, 0, 7.2, 1.6),
    activeGoldBars: [goldBar],
    activeShowdownCards: [showdownCard],
    activeSeats: [seatA, seatB],
    activeLasers: [laser],
    raycaster: new THREE.Raycaster(),
    pointerNdc: new THREE.Vector2(),
  };
}

function makeRoom(overrides: Partial<FirestoreRoom> = {}): FirestoreRoom {
  return {
    id: 'room-1',
    code: '1234',
    gameType: 'dead_last',
    status: 'dl_collusion',
    hostId: 'p1',
    createdAt: 0,
    dlRoundNumber: 2,
    dlVoteTurnNumber: 1,
    dlCenterPot: [3, 4, 5],
    dlAliveIds: ['p1', 'p2', 'p3'],
    dlTargetScore: 25,
    dlScores: { p1: 10, p2: 8, p3: 4 },
    ...overrides,
  } as FirestoreRoom;
}

function makePlayers(): FirestorePlayer[] {
  return [
    {
      id: 'p1',
      name: 'Viper',
      isHost: true,
      isReady: true,
      dlColorId: 'ruby',
      dlVoteTargetId: 'p2',
    } as FirestorePlayer,
    {
      id: 'p2',
      name: 'Rook',
      isHost: false,
      isReady: true,
      dlColorId: 'cobalt',
      dlVoteTargetId: null,
    } as FirestorePlayer,
  ];
}

describe('Dead Last 3D Arena Frame Animator & Sync Logic', () => {
  it('modulates vault gear rotation and phase lighting colors accurately', () => {
    const ctx = createMockSceneContext();
    const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 75);
    const currentLookAt = new THREE.Vector3(0, 0.14, 0);
    const targetLookAt = new THREE.Vector3(0, 0.14, 0);
    const focusSpotTargetPos = new THREE.Vector3(0, 2.2, 0);

    stepDeadLastArenaFrame({
      ctx,
      camera,
      orbit: createOrbitState(),
      status: 'dl_ambush_revenge',
      inspectedPlayerId: null,
      dt: 0.03,
      totalElapsed: 2.0,
      phaseElapsed: 0.1,
      hasFocalTarget: false,
      focalWorldTarget: new THREE.Vector3(),
      currentLookAt,
      targetLookAt,
      focusSpotTargetPos,
    });

    assert.ok(Math.abs(ctx.tableStage.vaultGearRing.rotation.y - 0.44) < 1e-6);
    assert.equal(ctx.tableStage.phaseHaloMat.color.getHex(), 0xc084fc);
    assert.equal(ctx.tableStage.ambienceAccentLight.color.getHex(), 0xa855f7);

    stepDeadLastArenaFrame({
      ctx,
      camera,
      orbit: createOrbitState(),
      status: 'dl_vote_reveal',
      inspectedPlayerId: null,
      dt: 0.03,
      totalElapsed: 2.1,
      phaseElapsed: 0.1,
      hasFocalTarget: false,
      focalWorldTarget: new THREE.Vector3(),
      currentLookAt,
      targetLookAt,
      focusSpotTargetPos,
    });
    assert.equal(ctx.tableStage.phaseHaloMat.color.getHex(), 0xf43f5e);
  });

  it('executes Beat 1 card flip, Beat 2 laser extend & impact ring, and Beat 3 crosshair & recoil', () => {
    const ctx = createMockSceneContext();
    const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 75);
    const currentLookAt = new THREE.Vector3(0, 0.14, 0);
    const targetLookAt = new THREE.Vector3(0, 0.14, 0);
    const focusSpotTargetPos = new THREE.Vector3(0, 2.2, 0);

    // Before delays (phaseElapsed = 0.05): lasers hidden, crosshairs hidden
    stepDeadLastArenaFrame({
      ctx,
      camera,
      orbit: createOrbitState(),
      status: 'dl_vote_reveal',
      inspectedPlayerId: null,
      dt: 0.04,
      totalElapsed: 1.0,
      phaseElapsed: 0.05,
      hasFocalTarget: false,
      focalWorldTarget: new THREE.Vector3(),
      currentLookAt,
      targetLookAt,
      focusSpotTargetPos,
    });
    assert.equal(ctx.activeLasers[0].beamExtendGroup.visible, false);
    assert.equal(ctx.activeSeats[0].crosshairGroup.visible, false);

    // At phaseElapsed = 0.72: gold bar flipped toward 0, Beat 1 card flipping, Beat 2 laser extended + impact ring active, Beat 3 crosshair active
    stepDeadLastArenaFrame({
      ctx,
      camera,
      orbit: createOrbitState(),
      status: 'dl_vote_reveal',
      inspectedPlayerId: null,
      dt: 0.05,
      totalElapsed: 2.0,
      phaseElapsed: 0.72,
      hasFocalTarget: true,
      focalWorldTarget: ctx.activeSeats[0].basePos.clone(),
      currentLookAt,
      targetLookAt,
      focusSpotTargetPos,
    });

    assert.ok(ctx.activeGoldBars[0].ingotPivot.rotation.z < Math.PI);
    assert.ok(ctx.activeShowdownCards[0].cardPivot.rotation.z < Math.PI);
    assert.ok(ctx.activeSeats[0].cardPivot.rotation.z < Math.PI);
    assert.equal(ctx.activeLasers[0].beamExtendGroup.visible, true);
    assert.equal(ctx.activeLasers[0].beamExtendGroup.scale.z, 1);
    assert.equal(ctx.activeLasers[0].impactRing.visible, true);
    assert.ok(ctx.activeLasers[0].impactRingMat.opacity > 0);
    assert.equal(ctx.activeSeats[0].crosshairGroup.visible, true);
    assert.ok(ctx.focusSpot.intensity > 0);
  });

  it('focuses spotlight and camera lookAt on inspected seat even if user orbited', () => {
    const ctx = createMockSceneContext();
    const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 75);
    const currentLookAt = new THREE.Vector3(0, 0.14, 0);
    const targetLookAt = new THREE.Vector3(0, 0.14, 0);
    const focusSpotTargetPos = new THREE.Vector3(0, 2.2, 0);

    stepDeadLastArenaFrame({
      ctx,
      camera,
      orbit: createOrbitState({ userInteracted: true }),
      status: 'dl_collusion',
      inspectedPlayerId: 'p2',
      dt: 0.05,
      totalElapsed: 3.0,
      phaseElapsed: 1.0,
      hasFocalTarget: false,
      focalWorldTarget: new THREE.Vector3(),
      currentLookAt,
      targetLookAt,
      focusSpotTargetPos,
    });

    assert.equal(ctx.activeSeats[1].crosshairGroup.visible, true);
    assert.ok(ctx.activeSeats[1].root.position.y > 0);
    assert.ok(ctx.focusSpot.intensity > 0);
    assert.ok(targetLookAt.x < 0);
    assert.ok(camera.position.y >= 0.68);
  });

  it('formats vault timers and resolves plaque copy across every Dead Last phase', () => {
    assert.equal(formatTimer(75), '1:15');
    assert.equal(formatTimer(5), '0:05');

    const players = makePlayers();
    const normalCollusion = resolveVaultPlaqueCopy({
      room: makeRoom({ status: 'dl_collusion' }),
      players,
      remainingSeconds: 25,
    });
    assert.equal(normalCollusion.accentHex, '#f59e0b');
    assert.ok(normalCollusion.headline.includes('0:25'));
    assert.ok(normalCollusion.subline.includes('1/3'));

    const urgentCollusion = resolveVaultPlaqueCopy({
      room: makeRoom({ status: 'dl_collusion' }),
      players,
      remainingSeconds: 10,
    });
    assert.equal(urgentCollusion.accentHex, '#f43f5e');

    const ambush = resolveVaultPlaqueCopy({
      room: makeRoom({ status: 'dl_ambush_revenge' }),
      players,
      remainingSeconds: null,
    });
    assert.equal(ambush.accentHex, '#c084fc');

    const noSurvivors = resolveVaultPlaqueCopy({
      room: makeRoom({
        status: 'dl_round_end',
        dlRoundSummary: {
          outcomeType: 'no_survivors',
          payouts: {},
        } as unknown as FirestoreRoom['dlRoundSummary'],
      }),
      players,
      remainingSeconds: null,
    });
    assert.equal(noSurvivors.accentHex, '#34d399');
    assert.ok(noSurvivors.subline.includes('ไม่มีผู้รอดชีวิต'));
  });

  it('produces deterministic render keys that react to center vault and seat updates', () => {
    const players = makePlayers();
    const roomA = makeRoom();
    const roomB = makeRoom({ dlCenterPot: [3, 4, 5, 6] });

    assert.notEqual(
      buildCenterVaultRenderKey({ room: roomA, players }),
      buildCenterVaultRenderKey({ room: roomB, players })
    );

    const roomScoreChanged = makeRoom({ dlScores: { p1: 15, p2: 8, p3: 4 } });
    assert.notEqual(
      buildSeatsRenderKey({ room: roomA, players }),
      buildSeatsRenderKey({ room: roomScoreChanged, players })
    );

    const playersShowdownLocked = [
      { ...players[0], dlShowdownChoice: 'share' as const },
      players[1],
    ];
    assert.notEqual(
      buildSeatsRenderKey({ room: makeRoom({ status: 'dl_showdown', dlAliveIds: ['p1', 'p2'] }), players }),
      buildSeatsRenderKey({
        room: makeRoom({ status: 'dl_showdown', dlAliveIds: ['p1', 'p2'] }),
        players: playersShowdownLocked,
      })
    );
  });

  it('smoothly sinks eliminated seats below table surface and dims their halo glow after impact', () => {
    const ctx = createMockSceneContext();
    const camera = new THREE.PerspectiveCamera(42, 1.6, 0.1, 75);
    const currentLookAt = new THREE.Vector3(0, 0.14, 0);
    const targetLookAt = new THREE.Vector3(0, 0.14, 0);
    const focusSpotTargetPos = new THREE.Vector3(0, 2.2, 0);

    // After impactBeatDelay + 0.35 (0.65 + 0.35 = 1.0), seatA (eliminated) sinks down & powers off
    for (let step = 0; step < 12; step += 1) {
      stepDeadLastArenaFrame({
        ctx,
        camera,
        orbit: createOrbitState(),
        status: 'dl_vote_reveal',
        inspectedPlayerId: null,
        dt: 0.05,
        totalElapsed: 2.0 + step * 0.05,
        phaseElapsed: 1.2 + step * 0.05,
        hasFocalTarget: false,
        focalWorldTarget: new THREE.Vector3(),
        currentLookAt,
        targetLookAt,
        focusSpotTargetPos,
      });
    }

    assert.ok(ctx.activeSeats[0].root.position.y < -0.1, 'Dead seat should sink toward -0.16');
    assert.ok(
      ctx.activeSeats[0].statusRingMat.emissiveIntensity < 0.1,
      'Dead seat status halo should power down'
    );
    assert.equal(ctx.activeSeats[1].root.position.y, 0, 'Living seat stays flush at table level');

    const showdownPlaque = resolveVaultPlaqueCopy({
      room: makeRoom({ status: 'dl_showdown', dlAliveIds: ['p1', 'p2'] }),
      players: [
        { ...makePlayers()[0], dlShowdownChoice: 'steal' },
        makePlayers()[1],
      ],
      remainingSeconds: null,
    });
    assert.ok(showdownPlaque.subline.includes('1/2'));
  });
});
