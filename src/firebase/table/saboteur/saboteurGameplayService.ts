import { collection, doc, getDocs, runTransaction } from '../../../services/roomPersistenceBridge';
import { db, ensureAuthUser } from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import {
  SabToolType,
  getSabCardDef,
  getSabToolLabel,
} from '../../../data/saboteurCards';
import {
  SabBoardMap,
  canPlacePathCard,
  coordKey,
  revealReachedGoals,
} from '../../../utils/saboteurEngine';
import { playSaboteurActionCard } from './saboteurActionCardService';
import {
  buildRoundEndUpdates,
  findNextActivePlayer,
} from './saboteurHelpers';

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
        sabDraftSelection: null,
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
        sabDraftSelection: null,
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
        sabDraftSelection: null,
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
        sabDraftSelection: null,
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

function isIpadTargetableCard(cardId: string): boolean {
  const def = getSabCardDef(cardId);
  if (!def) return false;
  if (def.kind === 'path') return true;
  return def.kind === 'action' && def.actionType === 'rockfall';
}

/**
 * Syncs the active turn player's selected Path/Rockfall card from Mobile to the iPad board.
 * Non-board cards (including Secret Map) always clear the iPad draft so private actions remain private.
 */
export async function syncSaboteurDraftSelection(
  roomId: string,
  playerId: string,
  selection: {
    cardId: string;
    rotated: boolean;
    previewCoord?: { x: number; y: number } | null;
  } | null
): Promise<void> {
  await ensureAuthUser();
  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as FirestoreRoom;

    if (
      room.status !== 'saboteur_playing' ||
      room.sabCurrentPlayerId !== playerId
    ) {
      return;
    }

    if (!selection || !isIpadTargetableCard(selection.cardId)) {
      if (room.sabDraftSelection) {
        tx.update(roomRef, {
          sabDraftSelection: null,
          ...buildRoomActivityTimestamps(),
        });
      }
      return;
    }

    const board: SabBoardMap = room.sabBoard || {};
    const def = getSabCardDef(selection.cardId);
    let nextPreview = selection.previewCoord ?? null;
    if (nextPreview && def?.kind === 'path') {
      if (
        !canPlacePathCard(
          board,
          selection.cardId,
          nextPreview.x,
          nextPreview.y,
          selection.rotated
        )
      ) {
        nextPreview = null;
      }
    }

    tx.update(roomRef, {
      sabDraftSelection: {
        playerId,
        roundNumber: room.sabRoundNumber || 1,
        turnIndex: room.sabTurnIndex ?? 0,
        cardId: selection.cardId,
        rotated: selection.rotated,
        previewCoord: nextPreview,
        updatedAt: new Date().toISOString(),
      },
      ...buildRoomActivityTimestamps(),
    });
  });
}

/**
 * Toggles 180-degree rotation on the active draft Path card from either Mobile or iPad.
 */
export async function rotateSaboteurDraftSelection(
  roomId: string,
  expectedPlayerId: string
): Promise<boolean> {
  await ensureAuthUser();
  let nextRotated = false;

  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as FirestoreRoom;
    const draft = room.sabDraftSelection;

    if (
      room.status !== 'saboteur_playing' ||
      room.sabCurrentPlayerId !== expectedPlayerId ||
      !draft ||
      draft.playerId !== expectedPlayerId ||
      draft.roundNumber !== (room.sabRoundNumber || 1) ||
      draft.turnIndex !== (room.sabTurnIndex ?? 0)
    ) {
      return;
    }

    const def = getSabCardDef(draft.cardId);
    if (!def || def.kind !== 'path') return;

    nextRotated = !draft.rotated;
    const board: SabBoardMap = room.sabBoard || {};
    let nextPreview = draft.previewCoord ?? null;
    if (
      nextPreview &&
      !canPlacePathCard(
        board,
        draft.cardId,
        nextPreview.x,
        nextPreview.y,
        nextRotated
      )
    ) {
      nextPreview = null;
    }

    tx.update(roomRef, {
      sabDraftSelection: {
        ...draft,
        rotated: nextRotated,
        previewCoord: nextPreview,
        updatedAt: new Date().toISOString(),
      },
      ...buildRoomActivityTimestamps(),
    });
  });

  return nextRotated;
}

/**
 * Sets or clears the preview target coordinate on the iPad board for the active Path or Rockfall draft.
 */
export async function setSaboteurDraftPreviewCoord(
  roomId: string,
  expectedPlayerId: string,
  coord: { x: number; y: number } | null
): Promise<void> {
  await ensureAuthUser();
  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomId);
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as FirestoreRoom;
    const draft = room.sabDraftSelection;

    if (
      room.status !== 'saboteur_playing' ||
      room.sabCurrentPlayerId !== expectedPlayerId ||
      !draft ||
      draft.playerId !== expectedPlayerId ||
      draft.roundNumber !== (room.sabRoundNumber || 1) ||
      draft.turnIndex !== (room.sabTurnIndex ?? 0)
    ) {
      return;
    }

    if (coord !== null) {
      const def = getSabCardDef(draft.cardId);
      const board: SabBoardMap = room.sabBoard || {};
      if (def?.kind === 'path') {
        const actorSnap = await tx.get(
          doc(db, 'rooms', roomId, 'players', expectedPlayerId)
        );
        const actor = actorSnap.exists()
          ? (actorSnap.data() as FirestorePlayer)
          : null;
        if (actor?.sabJailed || (actor?.sabBrokenTools?.length || 0) > 0) {
          throw new Error('ผู้เล่นถูกขังหรืออุปกรณ์พัง ยังวางอุโมงค์ไม่ได้');
        }
        if (
          !canPlacePathCard(board, draft.cardId, coord.x, coord.y, draft.rotated)
        ) {
          throw new Error('ตำแหน่งหรือทิศทางนี้ไม่สามารถวางอุโมงค์ได้');
        }
      } else if (def?.kind === 'action' && def.actionType === 'rockfall') {
        const targetTile = board[coordKey(coord.x, coord.y)];
        if (!targetTile || targetTile.isStart || targetTile.isGoal) {
          throw new Error('ไม่สามารถถล่มจุดเริ่มต้นหรือการ์ดเป้าหมายได้');
        }
      } else {
        return;
      }
    }

    tx.update(roomRef, {
      sabDraftSelection: {
        ...draft,
        previewCoord: coord,
        updatedAt: new Date().toISOString(),
      },
      ...buildRoomActivityTimestamps(),
    });
  });
}

/**
 * Confirms the currently previewed Path or Rockfall draft placement from the shared iPad board.
 */
export async function confirmSaboteurDraftFromIpad(
  roomId: string,
  expectedPlayerId: string,
  draftSnapshot: {
    cardId: string;
    rotated: boolean;
    previewCoord: { x: number; y: number };
    roundNumber: number;
    turnIndex: number;
  }
): Promise<void> {
  const def = getSabCardDef(draftSnapshot.cardId);
  if (!def) throw new Error('ไม่พบข้อมูลการ์ดที่เลือก');

  if (def.kind === 'path') {
    await playSaboteurPathTile(
      roomId,
      expectedPlayerId,
      draftSnapshot.cardId,
      draftSnapshot.previewCoord.x,
      draftSnapshot.previewCoord.y,
      draftSnapshot.rotated
    );
    return;
  }

  if (def.kind === 'action' && def.actionType === 'rockfall') {
    await playSaboteurActionCard(
      roomId,
      expectedPlayerId,
      draftSnapshot.cardId,
      { targetCoord: draftSnapshot.previewCoord }
    );
    return;
  }

  throw new Error('การ์ดประเภทนี้ต้องดำเนินการบนมือถือของผู้เล่น');
}
