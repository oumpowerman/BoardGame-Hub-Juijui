import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FirestorePlayer, FirestoreRoom } from '../firebase/table/types';
import {
  buildDefaultLobbyAyutthayaState,
  createInitialAyutthayaMatchState,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  placeSetupCanal,
  placeSetupVillage,
  rollAyutthayaDice,
} from './ayutthayaEngine';
import { AyutthayaActivePlayView } from '../components/ayutthaya/AyutthayaActivePlayView';
import { AyutthayaIpadBoardView } from '../components/ayutthaya/AyutthayaIpadBoardView';
import { AyutthayaFanDeckHand } from '../components/ayutthaya/AyutthayaFanDeckHand';
import { AyutthayaHexMapSvg } from '../components/ayutthaya/AyutthayaHexMapSvg';
import { AyutthayaCinematicOverlays } from '../components/ayutthaya/AyutthayaCinematicOverlays';
import { IpadFullscreenViewport } from '../components/common/IpadFullscreenViewport';

const NOW_ISO = '2026-12-10T00:00:00.000Z';

const PLAYERS: FirestorePlayer[] = [
  { id: 'u1', name: 'เจ้าสัวเอก', isHost: true, isReady: true, joinedAt: NOW_ISO },
  { id: 'bot_1', name: 'บอทสุพรรณ', isHost: false, isReady: true, joinedAt: NOW_ISO },
  { id: 'bot_2', name: 'บอทศรีราม', isHost: false, isReady: true, joinedAt: NOW_ISO },
  { id: 'bot_3', name: 'บอทมณี', isHost: false, isReady: true, joinedAt: NOW_ISO },
];

function makeRoom(
  status: FirestoreRoom['status'],
  gameState: ReturnType<typeof buildDefaultLobbyAyutthayaState>
): FirestoreRoom {
  return {
    id: 'room_test',
    roomCode: '1656',
    roomName: 'สำเภาทดสอบ',
    gameId: 'catan-frontier',
    hostId: 'u1',
    hostName: 'เจ้าสัวเอก',
    status,
    nightHour: 0,
    stolenHour: 0,
    maxPlayers: 4,
    playerCount: 4,
    winnerTeam: status === 'ayu_finished' ? 'ayu_winner' : 'in_progress',
    ipadConnected: false,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    gameState: gameState as unknown as Record<string, unknown>,
  };
}

const noop = () => {};

test('UI Phase 0 (Lobby Map Preview): renders 19-hex Chao Phraya SVG board preview cleanly', () => {
  const lobbyState = buildDefaultLobbyAyutthayaState(1, 1656099);
  const html = renderToStaticMarkup(
    React.createElement(AyutthayaHexMapSvg, {
      gameState: lobbyState,
      interactionMode: 'none',
      validVertexIds: [],
      validEdgeIds: [],
      compact: true,
    })
  );
  assert.ok(html.includes('เกาะเมืองอโยธยา'));
  assert.ok(html.includes('ข้าว'));
  assert.ok(html.includes('เครื่องเทศ'));
});

test('UI Phase 1–5 (Mobile/Desktop ActivePlayView & FanDeckHand): renders every phase and action button cleanly', () => {
  let state = createInitialAyutthayaMatchState(
    PLAYERS.map((p) => ({ id: p.id, name: p.name })),
    9999,
    1,
    10
  );

  const renderActive = (s: typeof state) =>
    renderToStaticMarkup(
      React.createElement(AyutthayaActivePlayView, {
        room: makeRoom(
          s.subPhase === 'finished'
            ? 'ayu_finished'
            : s.subPhase === 'setup_village' || s.subPhase === 'setup_canal'
            ? 'ayu_setup'
            : 'ayu_playing',
          s
        ),
        players: PLAYERS,
        gameState: s,
        currentUid: 'u1',
        isHost: true,
        onPlaceSetupVillage: noop,
        onPlaceSetupCanal: noop,
        onRollDice: noop,
        onSubmitMonsoonDiscard: noop,
        onMoveMonsoon: noop,
        onBuildCanal: noop,
        onBuildVillage: noop,
        onUpgradeCitadel: noop,
        onBuyDecree: noop,
        onPlayDecree: noop,
        onExecutePortTrade: noop,
        onProposePlayerTrade: noop,
        onRespondPlayerTrade: noop,
        onEndTurn: noop,
        onResetToLobby: noop,
        onOpenRuleGuide: noop,
      })
    );

  // Phase 1a: setup_village
  const htmlSetupVillage = renderActive(state);
  assert.ok(htmlSetupVillage.includes('ช่วงก่อตั้งเรือนแพ'));

  // Phase 1b: setup_canal
  state = placeSetupVillage(state, 'u1', getValidSetupVillageVertices(state)[0]);
  const htmlSetupCanal = renderActive(state);
  assert.ok(htmlSetupCanal.includes('ช่วงขุดคลองเริ่มต้น'));

  // Finish setup
  state = placeSetupCanal(state, 'u1', getValidSetupCanalEdges(state)[0]);
  while (state.subPhase === 'setup_village' || state.subPhase === 'setup_canal') {
    const pid = state.activePlayerId;
    if (state.subPhase === 'setup_village') {
      state = placeSetupVillage(state, pid, getValidSetupVillageVertices(state)[0]);
    } else {
      state = placeSetupCanal(state, pid, getValidSetupCanalEdges(state)[0]);
    }
  }

  // Phase 2: roll_phase
  const htmlRoll = renderActive(state);
  assert.ok(htmlRoll.includes('รอทอยลูกเต๋า'));
  assert.ok(htmlRoll.includes('ทอยลูกเต๋า'));

  // Phase 3: monsoon_move
  state = rollAyutthayaDice(state, 'u1', Math.random, [3, 4]);
  const htmlMonsoon = renderActive(state);
  assert.ok(htmlMonsoon.includes('เลือกช่องย้ายพายุน้ำหลาก'));

  // Phase 4: action_phase with all build & trade buttons
  state = rollAyutthayaDice(
    { ...state, subPhase: 'roll_phase' },
    'u1',
    Math.random,
    [2, 4]
  );
  state = {
    ...state,
    merchants: {
      ...state.merchants,
      u1: {
        ...state.merchants.u1,
        resources: { rice: 5, teak: 5, silk: 5, brick: 5, spices: 5 },
      },
    },
  };
  const htmlAction = renderToStaticMarkup(
    React.createElement(AyutthayaFanDeckHand, {
      gameState: state,
      myMerchant: state.merchants.u1,
      currentUid: 'u1',
      isMyTurn: true,
      selectedBuildMode: 'none',
      setSelectedBuildMode: noop,
      onRollDice: noop,
      onOpenTradeModal: noop,
      onOpenDecreeModal: noop,
      onEndTurn: noop,
    })
  );
  assert.ok(htmlAction.includes('ขุดคลอง'));
  assert.ok(htmlAction.includes('เรือนแพ'));
  assert.ok(htmlAction.includes('เมืองท่า'));
  assert.ok(htmlAction.includes('ค้าขาย / ท่าเรือ'));
  assert.ok(htmlAction.includes('สารตรา'));
  assert.ok(htmlAction.includes('จบเทิร์นส่งไม้ต่อ'));

  // Phase 5: finished victory banner & overlays
  const finishedState = {
    ...state,
    subPhase: 'finished' as const,
    winnerId: 'u1',
    winnerName: 'เจ้าสัวเอก',
  };
  const htmlFinished = renderActive(finishedState);
  assert.ok(htmlFinished.includes('กลับสู่ท่าเรือล็อบบี้เพื่อเปิดศึกใหม่'));

  const htmlVictoryOverlay = renderToStaticMarkup(
    React.createElement(AyutthayaCinematicOverlays, {
      gameState: finishedState,
      canResetToLobby: true,
      onResetToLobby: noop,
    })
  );
  assert.ok(htmlVictoryOverlay.includes('เปิดศึกการค้ารอบใหม่'));
  assert.ok(htmlVictoryOverlay.includes('ชมกระดานแผนที่'));
});

test('UI iPad Central Board View: renders roll, build, end turn, settings, and reset controls per phase', () => {
  let state = createInitialAyutthayaMatchState(
    PLAYERS.map((p) => ({ id: p.id, name: p.name })),
    12345,
    1,
    10
  );
  while (state.subPhase === 'setup_village' || state.subPhase === 'setup_canal') {
    const pid = state.activePlayerId;
    if (state.subPhase === 'setup_village') {
      state = placeSetupVillage(state, pid, getValidSetupVillageVertices(state)[0]);
    } else {
      state = placeSetupCanal(state, pid, getValidSetupCanalEdges(state)[0]);
    }
  }

  const renderIpad = (s: typeof state) =>
    renderToStaticMarkup(
      React.createElement(IpadFullscreenViewport, {
        children: React.createElement(AyutthayaIpadBoardView, {
          room: makeRoom(s.subPhase === 'finished' ? 'ayu_finished' : 'ayu_playing', s),
          players: PLAYERS,
          isVoiceEnabled: true,
          setIsVoiceEnabled: noop,
          onReplayGm: noop,
          onOpenRuleGuide: noop,
          onExitIpadMode: noop,
          onResetToLobby: noop,
        }),
      })
    );

  const htmlRollIpad = renderIpad(state);
  assert.ok(htmlRollIpad.includes('ทอยเต๋า'));
  assert.ok(htmlRollIpad.includes('เต็มจอ'));

  const actionState = rollAyutthayaDice(state, 'u1', Math.random, [2, 3]);
  const htmlActionIpad = renderIpad(actionState);
  assert.ok(htmlActionIpad.includes('+คลอง'));
  assert.ok(htmlActionIpad.includes('จบเทิร์น'));

  const finishedIpad = renderIpad({
    ...actionState,
    subPhase: 'finished',
    winnerId: 'u1',
    winnerName: 'เจ้าสัวเอก',
  });
  assert.ok(finishedIpad.includes('รอบใหม่'));
});
