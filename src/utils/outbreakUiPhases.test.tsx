import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FirestorePlayer, FirestoreRoom } from '../firebase/table/types';
import {
  buildDefaultLobbyOutbreakState,
  createHandItem,
  createInitialOutbreakMatchState,
} from './outbreakEngine';
import { OutbreakIpadBoardView } from '../components/outbreak/OutbreakIpadBoardView';
import { OutbreakIpadRosterDrawer } from '../components/outbreak/OutbreakIpadRosterDrawer';
import { OutbreakMobileController } from '../components/outbreak/OutbreakMobileController';
import { OutbreakActionModals } from '../components/outbreak/OutbreakActionModals';
import { OutbreakRuleGuideModal } from '../components/outbreak/OutbreakRuleGuideModal';
import { OutbreakGameState } from '../data/outbreakData';

const NOW_ISO = '2026-12-11T00:00:00.000Z';

const PLAYERS: FirestorePlayer[] = [
  { id: 'u1', name: 'ผู้บัญชาการเอก', isHost: true, isReady: true, joinedAt: NOW_ISO },
  { id: 'u2', name: 'ผู้รอดชีวิตโท', isHost: false, isReady: true, joinedAt: NOW_ISO },
  { id: 'bot_1', name: 'บอทสาม', isHost: false, isReady: true, joinedAt: NOW_ISO },
  { id: 'bot_2', name: 'บอทสี่', isHost: false, isReady: true, joinedAt: NOW_ISO },
];

function makeRoom(
  status: FirestoreRoom['status'],
  gameState: OutbreakGameState
): FirestoreRoom {
  return {
    id: 'room_ob_ui',
    roomCode: '2026',
    roomName: 'เขตกักกัน UI',
    gameId: 'outbreak-district',
    hostId: 'u1',
    hostName: 'ผู้บัญชาการเอก',
    status,
    nightHour: 0,
    stolenHour: 0,
    maxPlayers: 8,
    playerCount: 4,
    winnerTeam: status === 'ob_game_over' ? 'ob_escape' : 'in_progress',
    ipadConnected: true,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    gameState: gameState as unknown as Record<string, unknown>,
  };
}

const noop = () => {};

function renderMobile(state: OutbreakGameState, uid: string = 'u1') {
  return renderToStaticMarkup(
    React.createElement(OutbreakMobileController, {
      gameState: state,
      currentUid: uid,
      isHost: uid === 'u1',
      onMove: noop,
      onLoot: noop,
      onCraft: noop,
      onProposeTrade: noop,
      onRespondTrade: noop,
      onUseItemOrSkill: noop,
      onTriggerEscape: noop,
      onEndTurn: noop,
      onAlphaAction: noop,
      onSubmitDefense: noop,
      onSubmitScapegoatVote: noop,
      onDrawInfection: noop,
      onSubmitFood: noop,
      onAdvanceHorde: noop,
      onAdvanceDefenseReveal: noop,
      onResetToLobby: noop,
    })
  );
}

function renderIpad(state: OutbreakGameState) {
  return renderToStaticMarkup(
    React.createElement(OutbreakIpadBoardView, {
      room: makeRoom(
        state.subPhase === 'game_over' ? 'ob_game_over' : 'ob_action',
        state
      ),
      players: PLAYERS,
      gameState: state,
      isVoiceEnabled: true,
      setIsVoiceEnabled: noop,
      isSfxEnabled: true,
      setIsSfxEnabled: noop,
      onReplayGm: noop,
      onOpenRuleGuide: noop,
      onExitIpadMode: noop,
      onAdvanceHordeEvent: noop,
      onAdvanceDefenseReveal: noop,
      onResetToLobby: noop,
    })
  );
}

test('UI Dual-Screen Rendering: Mobile & iPad render cleanly across every Outbreak subPhase without leaking secrets', () => {
  const lobbyState = buildDefaultLobbyOutbreakState('quick', 4, 0);
  assert.equal(lobbyState.subPhase, 'lobby');

  let state = createInitialOutbreakMatchState(
    PLAYERS.map((p) => ({ id: p.id, name: p.name })),
    'quick',
    1,
    () => 0.37
  );

  // Assign u1 active turn and mark u2 as secret Carrier to assert zero leak on iPad board
  const startIdx = state.players.u1.tileIndex;
  state = {
    ...state,
    activePlayerId: 'u1',
    activeTurnIndex: 0,
    players: {
      ...state.players,
      u2: { ...state.players.u2, infectionStatus: 'carrier', bittenThisRound: true },
    },
  };

  // 1. Action Phase (Mobile + iPad)
  const mobileAction = renderMobile(state, 'u1');
  assert.ok(mobileAction.includes('ค้นหาของ (1 AP)'));
  assert.ok(mobileAction.includes('จบเทิร์น'));

  const ipadAction = renderIpad(state);
  assert.ok(ipadAction.includes('ช่วงปฏิบัติการ (Action)'));
  assert.ok(ipadAction.includes('แผนที่เมือง 3D เขตกักกันซอมบี้'));
  assert.equal(
    ipadAction.includes('พาหะไร้พ่าย'),
    false,
    'iPad board must NEVER leak secret Carrier role during active play'
  );

  // Verify collapsible Roster & Live Feed Drawer when opened (zero secret leaks)
  const drawerHtml = renderToStaticMarkup(
    React.createElement(OutbreakIpadRosterDrawer, {
      isOpen: true,
      onClose: noop,
      gameState: state,
      orderedPlayers: state.turnOrderIds.map((id) => state.players[id]).filter(Boolean),
    })
  );
  assert.ok(drawerHtml.includes('ซ่อนผลติดเชื้อลับ'));
  assert.equal(
    drawerHtml.includes('พาหะไร้พ่าย'),
    false,
    'iPad roster drawer must NEVER leak secret Carrier role'
  );

  // 2. Intense-mode pre-Panic helicopter must NOT show ready badge on iPad
  const prePanicHeli: OutbreakGameState = {
    ...state,
    stage: 'coop',
    day: 2,
    helicopterArrivesDay: 2,
    tiles: state.tiles.map((t, idx) =>
      idx === 0 ? { ...t, typeId: 'mall_rooftop', revealed: true } : t
    ),
  };
  assert.equal(
    renderIpad(prePanicHeli).includes('ฮ.ลงจอดแล้ว!'),
    false,
    'Helicopter ready badge must wait until Panic phase'
  );

  // 3. Horde Event Phase
  const hordeState: OutbreakGameState = {
    ...state,
    subPhase: 'horde_event',
    activeEventId: 'event_city_horde',
    activeEventSummaryTh: 'ซอมบี้ 1 ตัวทะลักเข้าทุกช่อง',
  };
  assert.ok(renderMobile(hordeState, 'u1').includes('ดำเนินการต่อสู่ช่วงป้องกัน'));
  assert.ok(renderIpad(hordeState).includes('เข้าสู่ช่วงป้องกัน'));

  // 4. Alpha Zombie Command Phase
  const alphaState: OutbreakGameState = {
    ...state,
    subPhase: 'alpha_turn',
    activeAlphaId: 'u1',
    players: {
      ...state.players,
      u1: { ...state.players.u1, hp: 0, isAlphaZombie: true, zombieAp: 2 },
    },
  };
  const mobileAlpha = renderMobile(alphaState, 'u1');
  assert.ok(mobileAlpha.includes('โหมดบัญชาการ Alpha Zombie'));
  assert.ok(mobileAlpha.includes('2 Z-AP'));

  // 5. Blind Defense & Defense Reveal (iPad shows ONLY total power, never individual weapons)
  const bat = createHandItem('baseball_bat', () => 0.11);
  const blindState: OutbreakGameState = {
    ...state,
    subPhase: 'blind_defense',
    players: {
      ...state.players,
      u1: { ...state.players.u1, hand: [bat] },
    },
    defenseTiles: [
      {
        tileIndex: startIdx,
        playerIds: ['u1', 'u2'],
        initialZombies: 2,
        initialTankHp: 0,
        submissions: {},
        resolved: false,
        totalAttack: 0,
        totalThreat: 2,
        succeeded: false,
        loudTriggered: false,
        gasExploded: false,
        summaryTh: '',
      },
    ],
  };
  const mobileBlind = renderMobile(blindState, 'u1');
  assert.ok(mobileBlind.includes('ป้องกันฝูงซอมบี้แบบปิด'));
  assert.ok(mobileBlind.includes('ไม้เบสบอล'));

  const ipadBlind = renderIpad(blindState);
  assert.ok(ipadBlind.includes('ป้องกันฝูงซอมบี้แบบปิด'));
  assert.equal(
    ipadBlind.includes('ไม้เบสบอล'),
    false,
    'iPad board must not leak individual weapons during blind defense'
  );

  const revealState: OutbreakGameState = {
    ...blindState,
    subPhase: 'defense_reveal',
    defenseTiles: [
      {
        ...blindState.defenseTiles[0],
        resolved: true,
        totalAttack: 3,
        succeeded: true,
        summaryTh: 'ต้านทานสำเร็จ! (พลังรวม 3 vs ฝูง 2)',
      },
    ],
  };
  assert.ok(renderIpad(revealState).includes('พลังโจมตีรวม: 3'));

  // 6. Scapegoat Vote
  const scapeState: OutbreakGameState = {
    ...state,
    stage: 'panic',
    subPhase: 'scapegoat_vote',
    scapegoatQueue: [
      {
        tileIndex: startIdx,
        voterIds: ['u1', 'u2'],
        votes: {},
        resolved: false,
        victimIds: [],
        wasTieOrTimeout: false,
        summaryTh: '',
      },
    ],
    activeScapegoatIndex: 0,
  };
  assert.ok(renderMobile(scapeState, 'u1').includes('โหวตแพะรับบาป'));

  // 7. Secret Infection Check
  const infectionState: OutbreakGameState = {
    ...state,
    subPhase: 'infection_check',
    players: {
      ...state.players,
      u1: { ...state.players.u1, needsInfectionDraw: true },
    },
  };
  assert.ok(renderMobile(infectionState, 'u1').includes('จั่วการ์ดตรวจเชื้อลับ'));

  // 8. End of Day (living vs escaped player message)
  const eodState: OutbreakGameState = {
    ...state,
    subPhase: 'end_of_day',
    foodPendingIds: ['u1'],
    players: {
      ...state.players,
      u2: { ...state.players.u2, escaped: true },
    },
  };
  assert.ok(renderMobile(eodState, 'u1').includes('บริโภคเสบียงประจำวันที่'));
  assert.ok(renderMobile(eodState, 'u2').includes('คุณหลบหนีออกจากเขตแล้ว'));

  // 9. Game Over Panel
  const gameOverState: OutbreakGameState = {
    ...state,
    subPhase: 'game_over',
    victory: {
      winType: 'escape',
      winnerIds: ['u1'],
      winnerNames: ['ผู้บัญชาการเอก'],
      headlineTh: 'หลบหนีออกจากเขตกักกันสำเร็จ!',
      detailTh: 'ผู้รอดชีวิตที่หนีขึ้นรถ/เฮลิคอปเตอร์ทัน: ผู้บัญชาการเอก',
    },
  };
  assert.ok(renderMobile(gameOverState, 'u1').includes('กลับล็อบบี้เพื่อเริ่มเกมใหม่'));
  const ipadGameOverHtml = renderIpad(gameOverState);
  assert.ok(ipadGameOverHtml.includes('หลบหนีออกจากเขตกักกันสำเร็จ!'));
  assert.ok(
    ipadGameOverHtml.includes('แผนที่เมือง 3D เขตกักกันซอมบี้'),
    'iPad board should render 3D city viewport by default'
  );
  assert.ok(
    ipadGameOverHtml.includes('สลับ 2D เรดาร์'),
    'Collapsible bottom dock should include 2D radar switch'
  );
  assert.ok(
    ipadGameOverHtml.includes('มุมสูง'),
    'Collapsible bottom dock should include overhead camera toggle'
  );
  assert.ok(
    ipadGameOverHtml.includes('ซ่อนแผงควบคุม'),
    'Collapsible bottom dock should include hide/expand handle'
  );
});

test('UI Modals & Bugfix Guards: Modals mount safely in SSR, RadarGrid hides helicopter badge until panic, and shotgun PvP requires ally items', async () => {
  const { OutbreakRadarGrid } = await import('../components/outbreak/OutbreakRadarGrid');
  const { OutbreakInventoryCraftTab } = await import(
    '../components/outbreak/OutbreakInventoryCraftTab'
  );

  const baseState = createInitialOutbreakMatchState(
    PLAYERS.map((p) => ({ id: p.id, name: p.name })),
    'intense',
    1,
    () => 0.25
  );
  const tilesWithHeli = baseState.tiles.map((t, idx) =>
    idx === 0
      ? { ...t, revealed: true, zombies: 2 }
      : idx === 1
      ? { ...t, revealed: true, zombies: 3 }
      : t.typeId === 'mall_rooftop'
      ? { ...t, revealed: true }
      : { ...t, revealed: true }
  );

  // 1. RadarGrid helicopter ready badge must NOT appear during coop stage even if day >= helicopterArrivesDay
  const coopHeliState = {
    ...baseState,
    stage: 'coop' as const,
    day: 4,
    helicopterArrivesDay: 4,
    tiles: tilesWithHeli,
  };
  const normalRadarHtml = renderToStaticMarkup(
    React.createElement(OutbreakRadarGrid, {
      gameState: coopHeliState,
      mode: 'ipad',
      currentUid: 'u1',
      highlightedTileIndices: [],
      onSelectTile: noop,
    })
  );
  assert.equal(
    normalRadarHtml.includes('ฮ.ลงจอดแล้ว'),
    false,
    'Helicopter badge must stay hidden during coop stage'
  );

  const panicHeliState = { ...coopHeliState, stage: 'panic' as const };
  const panicRadarHtml = renderToStaticMarkup(
    React.createElement(OutbreakRadarGrid, {
      gameState: panicHeliState,
      mode: 'ipad',
      currentUid: 'u1',
      highlightedTileIndices: [],
      onSelectTile: noop,
    })
  );
  assert.ok(
    panicRadarHtml.includes('ฮ.ลงจอดแล้ว'),
    'Helicopter badge must appear during panic stage once arrival day is reached'
  );

  // 2. InventoryCraftTab shotgun PvP button requires same-tile ally with items
  const { OUTBREAK_TILES } = await import('../data/outbreakData');
  const startTileIndex = baseState.players.u1.tileIndex;
  const u1WithShotgun = {
    ...baseState.players.u1,
    tileIndex: startTileIndex,
    ap: 2,
    hand: [{ instanceId: 'sg-1', itemId: 'shotgun' as const, usedThisRound: false }],
  };
  const u2Empty = { ...baseState.players.u2, tileIndex: startTileIndex, hand: [] };
  const centerTileDef = OUTBREAK_TILES[baseState.tiles[startTileIndex].typeId];
  const invNoLootHtml = renderToStaticMarkup(
    React.createElement(OutbreakInventoryCraftTab, {
      myPlayer: u1WithShotgun,
      currentTileDef: centerTileDef,
      sameTileAllies: [u2Empty],
      craftableRecipes: [],
      isMyActionTurn: true,
      isPanic: true,
      onCraft: noop,
      onUseItemOrSkill: noop,
      onSelectTargetAction: noop,
    })
  );
  assert.equal(
    invNoLootHtml.includes('ใช้ลูกซองข่มขู่ปล้น (1 AP)'),
    false,
    'Shotgun PvP button must not show when same-tile allies hold no items'
  );

  const u2WithLoot = {
    ...u2Empty,
    hand: [{ instanceId: 'food-1', itemId: 'canned_food' as const, usedThisRound: false }],
  };
  const invWithLootHtml = renderToStaticMarkup(
    React.createElement(OutbreakInventoryCraftTab, {
      myPlayer: u1WithShotgun,
      currentTileDef: centerTileDef,
      sameTileAllies: [u2WithLoot],
      craftableRecipes: [],
      isMyActionTurn: true,
      isPanic: true,
      onCraft: noop,
      onUseItemOrSkill: noop,
      onSelectTargetAction: noop,
    })
  );
  assert.ok(
    invWithLootHtml.includes('ใช้ลูกซองข่มขู่ปล้น (1 AP)'),
    'Shotgun PvP button must show when same-tile ally has stealable items'
  );

  // 3. Portal-based Modals mount safely in SSR without throwing
  const zombieSources = tilesWithHeli.filter((t) => t.zombies > 0);
  const modalHtml = renderToStaticMarkup(
    React.createElement(OutbreakActionModals, {
      gameState: panicHeliState,
      myPlayer: panicHeliState.players.u1,
      sameTileAllies: [u2WithLoot],
      unrevealedAdj: [],
      bittenPlayers: [],
      zombieSourceTiles: zombieSources,
      isTradeOpen: false,
      onCloseTrade: noop,
      tradePartnerId: 'u2',
      setTradePartnerId: noop,
      tradeMyItemId: '',
      setTradeMyItemId: noop,
      tradePartnerItemId: '',
      setTradePartnerItemId: noop,
      onProposeTrade: noop,
      targetActionMode: { kind: 'lure', sourceKind: 'broadcast_lure' },
      onCloseTargetAction: noop,
      onUseItemOrSkill: noop,
    })
  );
  assert.equal(typeof modalHtml, 'string');

  const guideHtml = renderToStaticMarkup(
    React.createElement(OutbreakRuleGuideModal, {
      isOpen: true,
      onClose: noop,
    })
  );
  assert.equal(typeof guideHtml, 'string');
});
