import {
  collection,
  doc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../config';
import { FirestorePlayer, FirestoreRoom } from './types';
import { buildRoomActivityTimestamps, isAutoControlledSeat } from './roomHelpers';
import { recordGameEloUpdates } from './leaderboardService';
import {
  SabRoleId,
  SabToolType,
  getSabCardDef,
  getSabToolLabel,
} from '../../data/saboteurCards';
import {
  DEFAULT_SAB_ROLE_CONFIG,
  SabRoleToggleConfig,
  buildAdaptedSaboteurDeck,
  buildConfiguredSaboteurRolePool,
  resolveSabRoleConfig,
} from '../../utils/saboteurRoleConfig';
import {
  SAB_GOAL_COORDS,
  SabBoardMap,
  SabPlayerScoreInput,
  calculateSaboteur2RoundScores,
  canPlacePathCard,
  coordKey,
  createInitialSaboteurBoard,
  evaluateGoldReachByTeam,
  revealReachedGoals,
} from '../../utils/saboteurEngine';

const SAB_INITIAL_HAND_SIZE = 6;

export async function registerSaboteurIpadBoard(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      sabIpadConnected: true,
      sabIpadLastSeen: new Date().toISOString(),
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateSaboteurLobbySettings(
  roomId: string,
  settings: {
    totalRounds?: 1 | 3;
    enableBoss?: boolean;
    enableProfiteer?: boolean;
    enableGeologist?: boolean;
  }
): Promise<void> {
  await ensureAuthUser();
  try {
    const payload: Record<string, unknown> = {
      ...buildRoomActivityTimestamps(),
    };
    if (settings.totalRounds === 1 || settings.totalRounds === 3) {
      payload.sabTotalRounds = settings.totalRounds;
    }
    if (typeof settings.enableBoss === 'boolean') {
      payload.sabEnableBoss = settings.enableBoss;
    }
    if (typeof settings.enableProfiteer === 'boolean') {
      payload.sabEnableProfiteer = settings.enableProfiteer;
    }
    if (typeof settings.enableGeologist === 'boolean') {
      payload.sabEnableGeologist = settings.enableGeologist;
    }
    await updateDoc(doc(db, 'rooms', roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateSaboteurSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host'
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      sabSpeakerMode: mode,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

async function setupSaboteurRound(
  roomId: string,
  players: FirestorePlayer[],
  roundNumber: number,
  existingGoldScores: Record<string, number>,
  totalRounds: 1 | 3,
  roleConfig: SabRoleToggleConfig = DEFAULT_SAB_ROLE_CONFIG
): Promise<void> {
  const ordered = [...players].sort((a, b) =>
    a.joinedAt.localeCompare(b.joinedAt)
  );
  const rolePool = buildConfiguredSaboteurRolePool(ordered.length, roleConfig);
  const deck = buildAdaptedSaboteurDeck(roleConfig);
  const board = createInitialSaboteurBoard();

  const turnOrderIds = ordered.map((p) => p.id);
  // Rotate starting player by roundNumber so everyone gets fair starts across 3 rounds
  const startIdx =
    turnOrderIds.length > 0 ? (roundNumber - 1) % turnOrderIds.length : 0;

  const goldScores: Record<string, number> = { ...existingGoldScores };
  for (const p of ordered) {
    if (typeof goldScores[p.id] !== 'number') {
      goldScores[p.id] = p.sabGold ?? 0;
    }
  }

  const authUser = await ensureAuthUser();
  const batch = writeBatch(db);
  ordered.forEach((p, idx) => {
    const assignedRole = rolePool[idx] || 'sab_digger_blue';
    const hand = deck.splice(0, SAB_INITIAL_HAND_SIZE);
    const autoAck = isAutoControlledSeat(p, authUser.uid);

    batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
      role: assignedRole,
      roleAcknowledged: autoAck,
      sabHand: hand,
      sabBrokenTools: [],
      sabJailed: false,
      sabHasTheft: false,
      sabGold: goldScores[p.id] ?? 0,
      sabLastRoundGold: 0,
      sabPeekedGoals: {},
      sabInspectedRoles: {},
    });
  });

  const unusedRoles = rolePool.slice(ordered.length);
  const nowIso = new Date().toISOString();

  batch.update(doc(db, 'rooms', roomId), {
    status: 'saboteur_role_deal',
    winnerTeam: 'in_progress',
    sabTotalRounds: totalRounds,
    sabEnableBoss: roleConfig.enableBoss,
    sabEnableProfiteer: roleConfig.enableProfiteer,
    sabEnableGeologist: roleConfig.enableGeologist,
    sabRoundNumber: roundNumber,
    sabTurnOrderIds: turnOrderIds,
    sabTurnIndex: startIdx,
    sabCurrentPlayerId: turnOrderIds[startIdx] || '',
    sabDeck: deck,
    sabDiscardCount: 0,
    sabUnusedRoles: unusedRoles,
    sabBoard: board,
    sabGoldScores: goldScores,
    sabPendingTheftIds: [],
    sabRoundSummary: null,
    sabLastEvent: {
      id: `evt_start_${roundNumber}_${Date.now()}`,
      type: 'round_start',
      actorId: 'system',
      actorName: 'Game Master',
      summaryTh: `เริ่มรอบที่ ${roundNumber}/${totalRounds}! แจกบทบาทลับและไพ่คนละ ${SAB_INITIAL_HAND_SIZE} ใบแล้ว`,
      timestamp: nowIso,
    },
    ...buildRoomActivityTimestamps(),
  });

  await batch.commit();
}

export async function startSaboteurMatch(
  roomId: string,
  players: FirestorePlayer[],
  totalRounds: 1 | 3 = 3,
  roleConfig: SabRoleToggleConfig = DEFAULT_SAB_ROLE_CONFIG
): Promise<void> {
  await ensureAuthUser();
  if (players.length < 3) {
    throw new Error('ต้องมีผู้เล่นอย่างน้อย 3 คนเพื่อเริ่มเกมซาโบทัว 2');
  }
  try {
    const initialScores: Record<string, number> = {};
    for (const p of players) {
      initialScores[p.id] = 0;
    }
    await setupSaboteurRound(
      roomId,
      players,
      1,
      initialScores,
      totalRounds,
      roleConfig
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function acknowledgeSaboteurRole(
  roomId: string,
  playerId: string
): Promise<void> {
  const authUser = await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', playerId), {
      roleAcknowledged: true,
    });

    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const allReady = playersSnap.docs.every((d) => {
      const p = d.data() as FirestorePlayer;
      return Boolean(p.roleAcknowledged) || isAutoControlledSeat(p, authUser.uid);
    });

    if (allReady) {
      await runTransaction(db, async (tx) => {
        const roomRef = doc(db, 'rooms', roomId);
        const rSnap = await tx.get(roomRef);
        if (!rSnap.exists()) return;
        const rData = rSnap.data() as FirestoreRoom;
        if (rData.status !== 'saboteur_role_deal') return;
        tx.update(roomRef, {
          status: 'saboteur_playing',
          ...buildRoomActivityTimestamps(),
        });
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function forceStartSaboteurPlaying(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'saboteur_playing',
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

interface NextTurnOutcome {
  roundEnded: boolean;
  nextTurnIndex: number;
  nextPlayerId: string;
}

function findNextActivePlayer(
  turnOrderIds: string[],
  currentIndex: number,
  handsById: Record<string, string[]>,
  deckLength: number
): NextTurnOutcome {
  const n = turnOrderIds.length;
  if (n === 0) {
    return { roundEnded: true, nextTurnIndex: 0, nextPlayerId: '' };
  }

  for (let offset = 1; offset <= n; offset += 1) {
    const idx = (currentIndex + offset) % n;
    const pid = turnOrderIds[idx];
    const handLen = (handsById[pid] || []).length;
    if (handLen > 0) {
      return { roundEnded: false, nextTurnIndex: idx, nextPlayerId: pid };
    }
  }

  return {
    roundEnded: deckLength === 0,
    nextTurnIndex: (currentIndex + 1) % n,
    nextPlayerId: turnOrderIds[(currentIndex + 1) % n] || '',
  };
}

function buildRoundEndUpdates(
  roomData: FirestoreRoom,
  allPlayers: FirestorePlayer[],
  board: SabBoardMap
) {
  const goldEval = evaluateGoldReachByTeam(board);
  const scoreInputs: SabPlayerScoreInput[] = allPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    role: (p.role as SabRoleId) || 'sab_digger_blue',
    jailed: Boolean(p.sabJailed),
    hasTheft: Boolean(p.sabHasTheft),
  }));

  const scoreOut = calculateSaboteur2RoundScores(scoreInputs, board, goldEval);
  const updatedGoldScores: Record<string, number> = {
    ...(roomData.sabGoldScores || {}),
  };

  for (const p of allPlayers) {
    const prev = updatedGoldScores[p.id] ?? p.sabGold ?? 0;
    const gained = scoreOut.roundGoldAwards[p.id] ?? 0;
    updatedGoldScores[p.id] = prev + gained;
  }

  const pendingTheftIds = allPlayers
    .filter((p) => Boolean(p.sabHasTheft) && !p.sabJailed)
    .map((p) => p.id);

  const winnerTeam: FirestoreRoom['winnerTeam'] =
    scoreOut.winnerFaction === 'blue'
      ? 'sab_blue'
      : scoreOut.winnerFaction === 'green'
      ? 'sab_green'
      : scoreOut.winnerFaction === 'both_diggers'
      ? 'sab_diggers'
      : 'sab_saboteurs';

  return {
    scoreOut,
    updatedGoldScores,
    pendingTheftIds,
    winnerTeam,
  };
}

/**
 * Play a Path Tile on the mine board (atomic Firestore transaction).
 */
export async function playSaboteurPathTile(
  roomId: string,
  playerId: string,
  cardId: string,
  x: number,
  y: number,
  rotated: boolean
): Promise<void> {
  await ensureAuthUser();

  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayerIds = playersSnap.docs.map((d) => d.id);

  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) throw new Error('ไม่พบห้องเกมนี้');
    const room = roomSnap.data() as FirestoreRoom;

    if (room.status !== 'saboteur_playing') {
      throw new Error('เกมไม่ได้อยู่ในช่วงลงไพ่');
    }
    if (room.sabCurrentPlayerId !== playerId) {
      throw new Error('ยังไม่ถึงเทิร์นของคุณ');
    }

    const playerDocs = await Promise.all(
      allPlayerIds.map((pid) => tx.get(doc(db, 'rooms', roomId, 'players', pid)))
    );
    const players: FirestorePlayer[] = playerDocs
      .filter((s) => s.exists())
      .map((s) => ({ ...(s.data() as FirestorePlayer), id: s.id }));

    const actor = players.find((p) => p.id === playerId);
    if (!actor) throw new Error('ไม่พบข้อมูลผู้เล่น');

    if (actor.sabJailed) {
      throw new Error('คุณกำลังติดกรงอยู่ ไม่สามารถวางการ์ดอุโมงค์ได้');
    }
    if ((actor.sabBrokenTools?.length || 0) > 0) {
      throw new Error('อุปกรณ์ของคุณพังอยู่ ต้องซ่อมก่อนจึงจะวางอุโมงค์ได้');
    }

    const hand = [...(actor.sabHand || [])];
    const cardIndex = hand.indexOf(cardId);
    if (cardIndex === -1) {
      throw new Error('ไม่พบการ์ดใบนี้บนมือคุณ');
    }

    const board: SabBoardMap = { ...(room.sabBoard || {}) };
    if (!canPlacePathCard(board, cardId, x, y, rotated)) {
      throw new Error('ตำแหน่งหรือทิศทางนี้ไม่สามารถวางอุโมงค์ได้');
    }

    // Place tile
    board[coordKey(x, y)] = {
      x,
      y,
      cardId,
      rotated,
      revealed: true,
      placedBy: actor.id,
    };

    // Remove card & draw 1 replacement
    hand.splice(cardIndex, 1);
    const deck = [...(room.sabDeck || [])];
    if (deck.length > 0) {
      const drawn = deck.shift()!;
      hand.push(drawn);
    }

    // Reveal any reached Goal cards
    const { updatedBoard, revealedGoals } = revealReachedGoals(board);
    const goldFound = revealedGoals.some((g) => g.isGold);
    const stoneFound = revealedGoals.some((g) => !g.isGold);

    const cardDef = getSabCardDef(cardId);
    const handsById: Record<string, string[]> = {};
    for (const p of players) {
      handsById[p.id] = p.id === actor.id ? hand : p.sabHand || [];
    }

    const turnOrder = room.sabTurnOrderIds || players.map((p) => p.id);
    const turnIdx = room.sabTurnIndex ?? 0;
    const nextOutcome = findNextActivePlayer(
      turnOrder,
      turnIdx,
      handsById,
      deck.length
    );

    const nowIso = new Date().toISOString();
    const shouldEndRound = goldFound || nextOutcome.roundEnded;

    tx.update(doc(db, 'rooms', roomId, 'players', actor.id), {
      sabHand: hand,
    });

    if (shouldEndRound) {
      const endData = buildRoundEndUpdates(room, players, updatedBoard);
      for (const p of players) {
        tx.update(doc(db, 'rooms', roomId, 'players', p.id), {
          sabGold: endData.updatedGoldScores[p.id] ?? 0,
          sabLastRoundGold: endData.scoreOut.roundGoldAwards[p.id] ?? 0,
          ...(p.id === actor.id ? { sabHand: hand } : {}),
        });
      }

      tx.update(roomRef, {
        status: 'saboteur_round_end',
        winnerTeam: endData.winnerTeam,
        sabBoard: updatedBoard,
        sabDeck: deck,
        sabGoldScores: endData.updatedGoldScores,
        sabPendingTheftIds: endData.pendingTheftIds,
        sabRoundSummary: {
          roundNumber: room.sabRoundNumber || 1,
          winnerFaction: endData.scoreOut.winnerFaction,
          winnerSummaryTh: endData.scoreOut.winnerSummaryTh,
          crystalsOnBoard: endData.scoreOut.crystalsOnBoard,
          roundGoldAwards: endData.scoreOut.roundGoldAwards,
          winnerPlayerIds: endData.scoreOut.winnerPlayerIds,
          theftLogs: [],
        },
        sabLastEvent: {
          id: `evt_goal_${Date.now()}`,
          type: goldFound ? 'goal_gold' : 'round_end',
          actorId: actor.id,
          actorName: actor.name,
          summaryTh: goldFound
            ? `${actor.name} ขุดเปิดพบขุมทองคำแล้ว! ${endData.scoreOut.winnerSummaryTh}`
            : `ไพ่หมดกองแล้ว! ${endData.scoreOut.winnerSummaryTh}`,
          highlightCoord: coordKey(x, y),
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    } else {
      const eventType = stoneFound ? 'goal_stone' : 'place_path';
      const summaryTh = stoneFound
        ? `${actor.name} ขุดเปิดการ์ดเป้าหมาย... แต่เป็นก้อนหินเปล่า!`
        : `${actor.name} วางอุโมงค์ "${cardDef?.nameTh || 'เส้นทาง'}"`;

      tx.update(roomRef, {
        sabBoard: updatedBoard,
        sabDeck: deck,
        sabTurnIndex: nextOutcome.nextTurnIndex,
        sabCurrentPlayerId: nextOutcome.nextPlayerId,
        sabLastEvent: {
          id: `evt_path_${Date.now()}`,
          type: eventType,
          actorId: actor.id,
          actorName: actor.name,
          summaryTh,
          highlightCoord: coordKey(x, y),
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    }
  });
}

export interface SabActionPayload {
  targetPlayerId?: string;
  toolToFix?: SabToolType;
  targetCoord?: { x: number; y: number };
  goalSlotIndex?: number;
}

/**
 * Play any Saboteur 1 / Saboteur 2 Action Card (atomic Firestore transaction).
 */
export async function playSaboteurActionCard(
  roomId: string,
  playerId: string,
  cardId: string,
  payload: SabActionPayload
): Promise<{
  privateResult?: {
    kind: 'map' | 'inspect' | 'swap_hats';
    title: string;
    detail: string;
    isGold?: boolean;
    roleId?: SabRoleId;
  };
}> {
  await ensureAuthUser();
  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayerIds = playersSnap.docs.map((d) => d.id);

  let privateResult:
    | {
        kind: 'map' | 'inspect' | 'swap_hats';
        title: string;
        detail: string;
        isGold?: boolean;
        roleId?: SabRoleId;
      }
    | undefined;

  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) throw new Error('ไม่พบห้องเกมนี้');
    const room = roomSnap.data() as FirestoreRoom;

    if (room.status !== 'saboteur_playing') {
      throw new Error('เกมไม่ได้อยู่ในช่วงลงไพ่');
    }
    if (room.sabCurrentPlayerId !== playerId) {
      throw new Error('ยังไม่ถึงเทิร์นของคุณ');
    }

    const def = getSabCardDef(cardId);
    if (!def || def.kind !== 'action') {
      throw new Error('การ์ดใบนี้ไม่ใช่การ์ดแอ็กชัน');
    }

    const playerDocs = await Promise.all(
      allPlayerIds.map((pid) => tx.get(doc(db, 'rooms', roomId, 'players', pid)))
    );
    const players: FirestorePlayer[] = playerDocs
      .filter((s) => s.exists())
      .map((s) => ({ ...(s.data() as FirestorePlayer), id: s.id }));

    const actor = players.find((p) => p.id === playerId);
    if (!actor) throw new Error('ไม่พบผู้เล่น');

    const actorHand = [...(actor.sabHand || [])];
    const cardIdx = actorHand.indexOf(cardId);
    if (cardIdx === -1) throw new Error('ไม่พบการ์ดใบนี้บนมือคุณ');
    actorHand.splice(cardIdx, 1);

    const deck = [...(room.sabDeck || [])];
    const board: SabBoardMap = { ...(room.sabBoard || {}) };
    const unusedRoles = [...(room.sabUnusedRoles || [])];
    const target = payload.targetPlayerId
      ? players.find((p) => p.id === payload.targetPlayerId)
      : undefined;

    const actorUpdates: Record<string, unknown> = {};
    const targetUpdates: Record<string, unknown> = {};
    const handsById: Record<string, string[]> = {};
    for (const p of players) {
      handsById[p.id] = p.sabHand || [];
    }

    let eventType: NonNullable<FirestoreRoom['sabLastEvent']>['type'] =
      'place_path';
    let summaryTh = '';
    let highlightCoord: string | undefined;
    let skipStandardDraw = false;

    switch (def.actionType) {
      case 'break_tool': {
        if (!target || target.id === actor.id) {
          throw new Error('กรุณาเลือกผู้เล่นคนอื่นที่จะพังอุปกรณ์');
        }
        const tool = def.tools?.[0];
        if (!tool) throw new Error('ไม่พบชนิดอุปกรณ์');
        const currentBroken = [...(target.sabBrokenTools || [])];
        if (currentBroken.includes(tool)) {
          throw new Error(`${target.name} มี${getSabToolLabel(tool)}พังอยู่แล้ว`);
        }
        currentBroken.push(tool);
        targetUpdates.sabBrokenTools = currentBroken;
        eventType = 'break_tool';
        summaryTh = `${actor.name} พัง${getSabToolLabel(tool)}ของ ${target.name}!`;
        break;
      }

      case 'fix_tool': {
        if (!target) throw new Error('กรุณาเลือกผู้เล่นที่จะซ่อมอุปกรณ์');
        const allowedTools = def.tools || [];
        const currentBroken = [...(target.sabBrokenTools || [])];
        const chosenTool =
          payload.toolToFix && allowedTools.includes(payload.toolToFix)
            ? payload.toolToFix
            : allowedTools.find((t) => currentBroken.includes(t));

        if (!chosenTool || !currentBroken.includes(chosenTool)) {
          throw new Error(`${target.name} ไม่มีอุปกรณ์ชนิดนี้ที่พังอยู่`);
        }
        const remaining = currentBroken.filter((t) => t !== chosenTool);
        if (target.id === actor.id) {
          actorUpdates.sabBrokenTools = remaining;
        } else {
          targetUpdates.sabBrokenTools = remaining;
        }
        eventType = 'fix_tool';
        summaryTh =
          target.id === actor.id
            ? `${actor.name} ซ่อม${getSabToolLabel(chosenTool)}ของตัวเองเรียบร้อย`
            : `${actor.name} ช่วยซ่อม${getSabToolLabel(chosenTool)}ให้ ${target.name}`;
        break;
      }

      case 'map': {
        const slotIdx = payload.goalSlotIndex;
        const goalDef = SAB_GOAL_COORDS.find((g) => g.slotIndex === slotIdx);
        if (!goalDef) throw new Error('กรุณาเลือกการ์ดเป้าหมายที่จะส่อง');
        const tile = board[coordKey(goalDef.x, goalDef.y)];
        if (!tile || !tile.isGoal) throw new Error('ไม่พบการ์ดเป้าหมายช่องนี้');
        const isGold = tile.cardId === 'goal_gold';
        const peekMap = {
          ...(actor.sabPeekedGoals || {}),
          [String(goalDef.slotIndex)]: isGold ? 'gold' : 'stone',
        };
        actorUpdates.sabPeekedGoals = peekMap;
        eventType = 'map';
        highlightCoord = coordKey(goalDef.x, goalDef.y);
        summaryTh = `${actor.name} ใช้แผนที่ลับแอบส่อง "${goalDef.label}"`;
        privateResult = {
          kind: 'map',
          title: `ผลส่องแผนที่: ${goalDef.label}`,
          detail: isGold
            ? 'พบขุมทองคำอยู่ช่องนี้! เก็บไว้เป็นความลับหรือหลอกล่อตามบทบาทคุณ'
            : 'ช่องนี้เป็นแค่ก้อนหินเปล่า ไม่มีทองคำ',
          isGold,
        };
        break;
      }

      case 'rockfall': {
        if (!payload.targetCoord) {
          throw new Error('กรุณาเลือกช่องอุโมงค์ที่จะถล่ม');
        }
        const key = coordKey(payload.targetCoord.x, payload.targetCoord.y);
        const tile = board[key];
        if (!tile || tile.isStart || tile.isGoal) {
          throw new Error('ไม่สามารถถล่มจุดเริ่มต้นหรือการ์ดเป้าหมายได้');
        }
        delete board[key];
        eventType = 'rockfall';
        highlightCoord = key;
        summaryTh = `${actor.name} ทิ้งหินถล่มทำลายอุโมงค์บนกระดาน!`;
        break;
      }

      case 'jail': {
        if (!target || target.id === actor.id) {
          throw new Error('กรุณาเลือกผู้เล่นคนอื่นที่จะขังกรง');
        }
        if (target.sabJailed) {
          throw new Error(`${target.name} ติดกรงอยู่แล้ว`);
        }
        targetUpdates.sabJailed = true;
        eventType = 'jail';
        summaryTh = `${actor.name} ขังกรง ${target.name}! ห้ามวางอุโมงค์และอดทองจนกว่าจะถูกปล่อย`;
        break;
      }

      case 'free_jail': {
        if (!target) throw new Error('กรุณาเลือกผู้เล่นที่จะปลดปล่อย');
        if (!target.sabJailed) {
          throw new Error(`${target.name} ไม่ได้ติดกรงอยู่`);
        }
        if (target.id === actor.id) {
          actorUpdates.sabJailed = false;
        } else {
          targetUpdates.sabJailed = false;
        }
        eventType = 'free_jail';
        summaryTh =
          target.id === actor.id
            ? `${actor.name} ไขกุญแจปลดปล่อยตัวเองออกจากกรง!`
            : `${actor.name} ช่วยปลดปล่อย ${target.name} ออกจากกรง!`;
        break;
      }

      case 'inspect': {
        if (!target || target.id === actor.id) {
          throw new Error('กรุณาเลือกผู้เล่นคนอื่นที่จะส่องบทบาท');
        }
        const targetRole = (target.role as SabRoleId) || 'sab_digger_blue';
        actorUpdates.sabInspectedRoles = {
          ...(actor.sabInspectedRoles || {}),
          [target.id]: targetRole,
        };
        eventType = 'inspect';
        summaryTh = `${actor.name} แอบตรวจสอบบทบาทลับของ ${target.name}!`;
        privateResult = {
          kind: 'inspect',
          title: `บทบาทลับของ ${target.name}`,
          detail: 'ข้อมูลนี้เห็นเฉพาะเครื่องของคุณเท่านั้น',
          roleId: targetRole,
        };
        break;
      }

      case 'swap_hats': {
        if (!target) throw new Error('กรุณาเลือกผู้เล่นที่จะสลับหมวก');
        if (unusedRoles.length === 0) {
          throw new Error('ไม่มีการ์ดบทบาทสำรองเหลือในกองแล้ว');
        }
        const oldRole = (target.role as SabRoleId) || 'sab_digger_blue';
        const newRole = unusedRoles.shift() as SabRoleId;
        unusedRoles.push(oldRole);
        if (target.id === actor.id) {
          actorUpdates.role = newRole;
          privateResult = {
            kind: 'swap_hats',
            title: 'คุณเปลี่ยนบทบาทใหม่แล้ว!',
            detail: 'ดูบทบาทใหม่ของคุณและปรับแผนการขุดทันที',
            roleId: newRole,
          };
        } else {
          targetUpdates.role = newRole;
        }
        eventType = 'swap_hats';
        summaryTh =
          target.id === actor.id
            ? `${actor.name} สลับหมวกเปลี่ยนบทบาทลับของตัวเอง!`
            : `${actor.name} ใช้การ์ดสลับหมวก เปลี่ยนบทบาทลับของ ${target.name}!`;
        break;
      }

      case 'swap_hands': {
        if (!target || target.id === actor.id) {
          throw new Error('กรุณาเลือกผู้เล่นคนอื่นที่จะสลับไพ่บนมือ');
        }
        const targetHand = [...(target.sabHand || [])];
        const newActorHand = [...targetHand];
        const newTargetHand = [...actorHand];
        // Target receives 1 extra draw per official Saboteur 2 rule
        if (deck.length > 0) {
          newTargetHand.push(deck.shift()!);
        }
        actorUpdates.sabHand = newActorHand;
        targetUpdates.sabHand = newTargetHand;
        handsById[actor.id] = newActorHand;
        handsById[target.id] = newTargetHand;
        skipStandardDraw = true;
        eventType = 'swap_hands';
        summaryTh = `${actor.name} สลับไพ่บนมือทั้งหมดกับ ${target.name}!`;
        break;
      }

      case 'theft': {
        if (actor.sabHasTheft) {
          throw new Error('คุณมีการ์ดลอบขโมยทองวางอยู่หน้าตัวแล้ว');
        }
        actorUpdates.sabHasTheft = true;
        eventType = 'theft';
        summaryTh = `${actor.name} วางการ์ด "ลอบขโมยทอง" ไว้หน้าตัวเอง เตรียมฉกทองตอนจบรอบ!`;
        break;
      }

      case 'hands_off': {
        if (!target || target.id === actor.id) {
          throw new Error('กรุณาเลือกผู้เล่นที่มีการ์ดลอบขโมยทอง');
        }
        if (!target.sabHasTheft) {
          throw new Error(`${target.name} ไม่มีการ์ดลอบขโมยทองวางอยู่`);
        }
        targetUpdates.sabHasTheft = false;
        eventType = 'hands_off';
        summaryTh = `${actor.name} ใช้ "มือห่างๆ ทองข้า!" ทำลายการ์ดขโมยทองของ ${target.name}!`;
        break;
      }
    }

    if (!skipStandardDraw) {
      if (deck.length > 0) {
        actorHand.push(deck.shift()!);
      }
      actorUpdates.sabHand = actorHand;
      handsById[actor.id] = actorHand;
    }

    tx.update(doc(db, 'rooms', roomId, 'players', actor.id), actorUpdates);
    if (target && target.id !== actor.id && Object.keys(targetUpdates).length > 0) {
      tx.update(doc(db, 'rooms', roomId, 'players', target.id), targetUpdates);
    }

    const turnOrder = room.sabTurnOrderIds || players.map((p) => p.id);
    const turnIdx = room.sabTurnIndex ?? 0;
    const nextOutcome = findNextActivePlayer(
      turnOrder,
      turnIdx,
      handsById,
      deck.length
    );

    const nowIso = new Date().toISOString();

    if (nextOutcome.roundEnded) {
      const updatedPlayers = players.map((p) => {
        if (p.id === actor.id) return { ...p, ...actorUpdates };
        if (target && p.id === target.id) return { ...p, ...targetUpdates };
        return p;
      });
      const endData = buildRoundEndUpdates(room, updatedPlayers, board);

      for (const p of updatedPlayers) {
        tx.update(doc(db, 'rooms', roomId, 'players', p.id), {
          sabGold: endData.updatedGoldScores[p.id] ?? 0,
          sabLastRoundGold: endData.scoreOut.roundGoldAwards[p.id] ?? 0,
        });
      }

      tx.update(roomRef, {
        status: 'saboteur_round_end',
        winnerTeam: endData.winnerTeam,
        sabBoard: board,
        sabDeck: deck,
        sabUnusedRoles: unusedRoles,
        sabDiscardCount: (room.sabDiscardCount || 0) + 1,
        sabGoldScores: endData.updatedGoldScores,
        sabPendingTheftIds: endData.pendingTheftIds,
        sabRoundSummary: {
          roundNumber: room.sabRoundNumber || 1,
          winnerFaction: endData.scoreOut.winnerFaction,
          winnerSummaryTh: endData.scoreOut.winnerSummaryTh,
          crystalsOnBoard: endData.scoreOut.crystalsOnBoard,
          roundGoldAwards: endData.scoreOut.roundGoldAwards,
          winnerPlayerIds: endData.scoreOut.winnerPlayerIds,
          theftLogs: [],
        },
        sabLastEvent: {
          id: `evt_end_${Date.now()}`,
          type: 'round_end',
          actorId: actor.id,
          actorName: actor.name,
          summaryTh: `${summaryTh} — ไพ่หมดกอง! ${endData.scoreOut.winnerSummaryTh}`,
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    } else {
      tx.update(roomRef, {
        sabBoard: board,
        sabDeck: deck,
        sabUnusedRoles: unusedRoles,
        sabDiscardCount: (room.sabDiscardCount || 0) + 1,
        sabTurnIndex: nextOutcome.nextTurnIndex,
        sabCurrentPlayerId: nextOutcome.nextPlayerId,
        sabLastEvent: {
          id: `evt_act_${Date.now()}`,
          type: eventType,
          actorId: actor.id,
          actorName: actor.name,
          ...(target ? { targetName: target.name } : {}),
          ...(highlightCoord ? { highlightCoord } : {}),
          summaryTh,
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    }
  });

  return { privateResult };
}

/**
 * Discard 1-3 cards to pass turn (draw matching count) OR
 * Official Saboteur 2 rule: Discard 2 cards to repair 1 broken tool on self (draw 1 card).
 */
export async function discardSaboteurCards(
  roomId: string,
  playerId: string,
  cardIds: string[],
  repairTool?: SabToolType
): Promise<void> {
  await ensureAuthUser();
  if (cardIds.length < 1 || cardIds.length > 3) {
    throw new Error('สามารถทิ้งไพ่ได้ 1 ถึง 3 ใบต่อเทิร์น');
  }
  if (repairTool && cardIds.length !== 2) {
    throw new Error('การซ่อมอุปกรณ์ด้วยไพ่ต้องทิ้งไพ่จำนวน 2 ใบ');
  }

  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayerIds = playersSnap.docs.map((d) => d.id);

  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) throw new Error('ไม่พบห้องเกมนี้');
    const room = roomSnap.data() as FirestoreRoom;

    if (room.status !== 'saboteur_playing') {
      throw new Error('เกมไม่ได้อยู่ในช่วงลงไพ่');
    }
    if (room.sabCurrentPlayerId !== playerId) {
      throw new Error('ยังไม่ถึงเทิร์นของคุณ');
    }

    const playerDocs = await Promise.all(
      allPlayerIds.map((pid) => tx.get(doc(db, 'rooms', roomId, 'players', pid)))
    );
    const players: FirestorePlayer[] = playerDocs
      .filter((s) => s.exists())
      .map((s) => ({ ...(s.data() as FirestorePlayer), id: s.id }));

    const actor = players.find((p) => p.id === playerId);
    if (!actor) throw new Error('ไม่พบข้อมูลผู้เล่น');

    const hand = [...(actor.sabHand || [])];
    for (const cid of cardIds) {
      const idx = hand.indexOf(cid);
      if (idx === -1) throw new Error('ไม่พบการ์ดที่เลือกทิ้งบนมือคุณ');
      hand.splice(idx, 1);
    }

    const brokenTools = [...(actor.sabBrokenTools || [])];
    if (repairTool) {
      if (!brokenTools.includes(repairTool)) {
        throw new Error(`คุณไม่ได้มี${getSabToolLabel(repairTool)}พังอยู่`);
      }
    }
    const nextBrokenTools = repairTool
      ? brokenTools.filter((t) => t !== repairTool)
      : brokenTools;

    const deck = [...(room.sabDeck || [])];
    const drawCount = repairTool ? 1 : cardIds.length;
    for (let i = 0; i < drawCount; i += 1) {
      if (deck.length > 0) {
        hand.push(deck.shift()!);
      }
    }

    const handsById: Record<string, string[]> = {};
    for (const p of players) {
      handsById[p.id] = p.id === actor.id ? hand : p.sabHand || [];
    }

    tx.update(doc(db, 'rooms', roomId, 'players', actor.id), {
      sabHand: hand,
      sabBrokenTools: nextBrokenTools,
    });

    const turnOrder = room.sabTurnOrderIds || players.map((p) => p.id);
    const turnIdx = room.sabTurnIndex ?? 0;
    const nextOutcome = findNextActivePlayer(
      turnOrder,
      turnIdx,
      handsById,
      deck.length
    );

    const nowIso = new Date().toISOString();
    const summaryTh = repairTool
      ? `${actor.name} ทิ้งไพ่ 2 ใบเพื่อซ่อม${getSabToolLabel(repairTool)}ของตัวเอง`
      : `${actor.name} ทิ้งไพ่คว่ำหน้า ${cardIds.length} ใบและผ่านเทิร์น`;

    if (nextOutcome.roundEnded) {
      const board: SabBoardMap = { ...(room.sabBoard || {}) };
      const endData = buildRoundEndUpdates(room, players, board);
      for (const p of players) {
        tx.update(doc(db, 'rooms', roomId, 'players', p.id), {
          sabGold: endData.updatedGoldScores[p.id] ?? 0,
          sabLastRoundGold: endData.scoreOut.roundGoldAwards[p.id] ?? 0,
        });
      }

      tx.update(roomRef, {
        status: 'saboteur_round_end',
        winnerTeam: endData.winnerTeam,
        sabDeck: deck,
        sabDiscardCount: (room.sabDiscardCount || 0) + cardIds.length,
        sabGoldScores: endData.updatedGoldScores,
        sabPendingTheftIds: endData.pendingTheftIds,
        sabRoundSummary: {
          roundNumber: room.sabRoundNumber || 1,
          winnerFaction: endData.scoreOut.winnerFaction,
          winnerSummaryTh: endData.scoreOut.winnerSummaryTh,
          crystalsOnBoard: endData.scoreOut.crystalsOnBoard,
          roundGoldAwards: endData.scoreOut.roundGoldAwards,
          winnerPlayerIds: endData.scoreOut.winnerPlayerIds,
          theftLogs: [],
        },
        sabLastEvent: {
          id: `evt_end_${Date.now()}`,
          type: 'round_end',
          actorId: actor.id,
          actorName: actor.name,
          summaryTh: `${summaryTh} — ไพ่หมดกอง! ${endData.scoreOut.winnerSummaryTh}`,
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    } else {
      tx.update(roomRef, {
        sabDeck: deck,
        sabDiscardCount: (room.sabDiscardCount || 0) + cardIds.length,
        sabTurnIndex: nextOutcome.nextTurnIndex,
        sabCurrentPlayerId: nextOutcome.nextPlayerId,
        sabLastEvent: {
          id: `evt_disc_${Date.now()}`,
          type: repairTool ? 'discard_repair' : 'discard',
          actorId: actor.id,
          actorName: actor.name,
          summaryTh,
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    }
  });
}

/**
 * Execute end-of-round Theft card: steal 1 gold nugget from another player who has gold > 0.
 */
export async function executeSaboteurTheft(
  roomId: string,
  thiefId: string,
  victimId: string | null // null = skip if nobody has gold
): Promise<void> {
  await ensureAuthUser();
  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const rSnap = await tx.get(roomRef);
    if (!rSnap.exists()) return;
    const room = rSnap.data() as FirestoreRoom;
    if (room.status !== 'saboteur_round_end') return;

    const pending = [...(room.sabPendingTheftIds || [])];
    if (!pending.includes(thiefId)) return;

    const remaining = pending.filter((id) => id !== thiefId);
    const scores = { ...(room.sabGoldScores || {}) };
    const summary = room.sabRoundSummary;
    const theftLogs = [...(summary?.theftLogs || [])];

    const thiefSnap = await tx.get(doc(db, 'rooms', roomId, 'players', thiefId));
    const thiefName = thiefSnap.exists()
      ? (thiefSnap.data() as FirestorePlayer).name
      : 'นักขโมย';

    let logEntry = `${thiefName} ไม่สามารถขโมยทองได้ (ไม่มีใครมีทอง)`;
    if (victimId && victimId !== thiefId && (scores[victimId] ?? 0) > 0) {
      const victimSnap = await tx.get(
        doc(db, 'rooms', roomId, 'players', victimId)
      );
      const victimName = victimSnap.exists()
        ? (victimSnap.data() as FirestorePlayer).name
        : 'เป้าหมาย';
      scores[victimId] = Math.max(0, (scores[victimId] ?? 0) - 1);
      scores[thiefId] = (scores[thiefId] ?? 0) + 1;
      tx.update(doc(db, 'rooms', roomId, 'players', victimId), {
        sabGold: scores[victimId],
      });
      tx.update(doc(db, 'rooms', roomId, 'players', thiefId), {
        sabGold: scores[thiefId],
        sabHasTheft: false,
      });
      logEntry = `${thiefName} ลอบขโมยทอง 1 ก้อนจาก ${victimName}!`;
    } else {
      tx.update(doc(db, 'rooms', roomId, 'players', thiefId), {
        sabHasTheft: false,
      });
    }

    theftLogs.push(logEntry);
    tx.update(roomRef, {
      sabGoldScores: scores,
      sabPendingTheftIds: remaining,
      ...(summary
        ? { sabRoundSummary: { ...summary, theftLogs } }
        : {}),
      sabLastEvent: {
        id: `evt_steal_${Date.now()}`,
        type: 'theft_steal',
        actorId: thiefId,
        actorName: thiefName,
        summaryTh: logEntry,
        timestamp: new Date().toISOString(),
      },
      ...buildRoomActivityTimestamps(),
    });
  });
}

/**
 * Advance to next round (in 3-round mode) OR finish the match and update Leaderboard ELO.
 */
export async function advanceSaboteurNextRoundOrFinish(
  roomId: string,
  room: FirestoreRoom,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  const currentRound = room.sabRoundNumber || 1;
  const totalRounds = (room.sabTotalRounds || 3) as 1 | 3;

  if (currentRound < totalRounds) {
    await setupSaboteurRound(
      roomId,
      players,
      currentRound + 1,
      room.sabGoldScores || {},
      totalRounds,
      resolveSabRoleConfig(room)
    );
    return;
  }

  // Match Complete! Find top gold scorers and update Leaderboard
  const scores = room.sabGoldScores || {};
  const maxGold = Math.max(0, ...players.map((p) => scores[p.id] ?? p.sabGold ?? 0));

  await updateDoc(doc(db, 'rooms', roomId), {
    status: 'saboteur_game_over',
    ...buildRoomActivityTimestamps(),
  });

  // Update leaderboard stats for human players
  await recordGameEloUpdates(players, 'ซาโบทัว 2 (Saboteur 2)', (p) => {
    const g = scores[p.id] ?? p.sabGold ?? 0;
    return maxGold > 0 && g === maxGold;
  }).catch(() => {});
}

export async function resetSaboteurToLobby(
  roomId: string,
  players: FirestorePlayer[]
): Promise<void> {
  await ensureAuthUser();
  try {
    const batch = writeBatch(db);
    for (const p of players) {
      batch.update(doc(db, 'rooms', roomId, 'players', p.id), {
        role: null,
        roleAcknowledged: false,
        sabHand: [],
        sabBrokenTools: [],
        sabJailed: false,
        sabHasTheft: false,
        sabGold: 0,
        sabLastRoundGold: 0,
        sabPeekedGoals: {},
        sabInspectedRoles: {},
      });
    }
    batch.update(doc(db, 'rooms', roomId), {
      status: 'lobby',
      winnerTeam: 'in_progress',
      sabRoundNumber: 1,
      sabTurnOrderIds: [],
      sabTurnIndex: 0,
      sabCurrentPlayerId: '',
      sabDeck: [],
      sabDiscardCount: 0,
      sabUnusedRoles: [],
      sabBoard: {},
      sabGoldScores: {},
      sabPendingTheftIds: [],
      sabRoundSummary: null,
      sabLastEvent: null,
      ...buildRoomActivityTimestamps(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
