import {
  collection,
  doc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps, isAutoControlledSeat } from '../roomHelpers';
import {
  DEFAULT_SAB_ROLE_CONFIG,
  SabRoleToggleConfig,
  buildAdaptedSaboteurDeck,
  buildConfiguredSaboteurRolePool,
} from '../../../utils/saboteurRoleConfig';
import { createInitialSaboteurBoard } from '../../../utils/saboteurEngine';
import { SAB_INITIAL_HAND_SIZE } from './saboteurHelpers';

/**
 * Registers a dedicated iPad Central Board connection for a Saboteur 2 table.
 */
export async function registerSaboteurIpadBoard(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  try {
    const nowIso = new Date().toISOString();
    await updateDoc(doc(db, 'rooms', roomId), {
      ipadConnected: true,
      ipadLastSeen: nowIso,
      sabIpadConnected: true,
      sabIpadLastSeen: nowIso,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Updates pre-game lobby rule configuration (total rounds and optional Boss/Profiteer/Geologist roles).
 */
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

/**
 * Switches designated Game Master audio speaker between iPad Central Board and Host device.
 */
export async function updateSaboteurSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host'
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      speakerMode: mode,
      sabSpeakerMode: mode,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * Deals secret roles, resets per-round player state, initializes the mine board,
 * and transitions the room to `saboteur_role_deal`.
 */
export async function setupSaboteurRound(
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
      sabRoleSwapNotice: null,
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
    sabDraftSelection: null,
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

/**
 * Starts a new Saboteur 2 match from Round 1 with zeroed gold scores.
 */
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

/**
 * Marks a player's secret role as acknowledged and auto-starts playing once all humans are ready.
 */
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

/**
 * Host override to advance from secret role reveal directly into active turn play.
 */
export async function forceStartSaboteurPlaying(
  roomId: string
): Promise<void> {
  await ensureAuthUser();
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'saboteur_playing',
      sabDraftSelection: null,
      ...buildRoomActivityTimestamps(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}
