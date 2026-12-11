import { collection, doc, getDocs, runTransaction } from '../../../services/roomPersistenceBridge';
import { db, ensureAuthUser } from '../../config';
import { FirestorePlayer, FirestoreRoom } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import {
  SabActionCardDef,
  SabRoleId,
  getSabCardDef,
  getSabToolLabel,
} from '../../../data/saboteurCards';
import {
  SAB_GOAL_COORDS,
  SabBoardMap,
  coordKey,
} from '../../../utils/saboteurEngine';
import {
  computeSaboteurRolePoolBreakdown,
  pickDistinctSwapRole,
  resolveSabRoleConfig,
} from '../../../utils/saboteurRoleConfig';
import {
  SabActionPayload,
  SabPrivateActionResult,
  buildRoundEndUpdates,
  findNextActivePlayer,
} from './saboteurHelpers';

type SabActionEventType = NonNullable<FirestoreRoom['sabLastEvent']>['type'];

interface ActionExecutionContext {
  def: SabActionCardDef;
  actor: FirestorePlayer;
  target: FirestorePlayer | undefined;
  payload: SabActionPayload;
  actorHand: string[];
  deck: string[];
  board: SabBoardMap;
  unusedRoles: SabRoleId[];
  activeRoles: SabRoleId[];
  eventId: string;
  nowIso: string;
  actorUpdates: Record<string, unknown>;
  targetUpdates: Record<string, unknown>;
  handsById: Record<string, string[]>;
}

interface ActionHandlerOutput {
  eventType: SabActionEventType;
  summaryTh: string;
  highlightCoord?: string;
  skipStandardDraw?: boolean;
  privateResult?: SabPrivateActionResult;
}

function applyBreakOrFixToolAction(
  ctx: ActionExecutionContext
): ActionHandlerOutput {
  const { def, actor, target, payload, actorUpdates, targetUpdates } = ctx;

  if (def.actionType === 'break_tool') {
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
    return {
      eventType: 'break_tool',
      summaryTh: `${actor.name} พัง${getSabToolLabel(tool)}ของ ${target.name}!`,
    };
  }

  // fix_tool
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
  return {
    eventType: 'fix_tool',
    summaryTh:
      target.id === actor.id
        ? `${actor.name} ซ่อม${getSabToolLabel(chosenTool)}ของตัวเองเรียบร้อย`
        : `${actor.name} ช่วยซ่อม${getSabToolLabel(chosenTool)}ให้ ${target.name}`,
  };
}

function applyMapOrRockfallAction(
  ctx: ActionExecutionContext
): ActionHandlerOutput {
  const { def, actor, payload, board, actorUpdates } = ctx;

  if (def.actionType === 'map') {
    const slotIdx = payload.goalSlotIndex;
    const goalDef = SAB_GOAL_COORDS.find((g) => g.slotIndex === slotIdx);
    if (!goalDef) throw new Error('กรุณาเลือกการ์ดเป้าหมายที่จะส่อง');
    const tile = board[coordKey(goalDef.x, goalDef.y)];
    if (!tile || !tile.isGoal) throw new Error('ไม่พบการ์ดเป้าหมายช่องนี้');
    const isGold = tile.cardId === 'goal_gold';
    actorUpdates.sabPeekedGoals = {
      ...(actor.sabPeekedGoals || {}),
      [String(goalDef.slotIndex)]: isGold ? 'gold' : 'stone',
    };
    return {
      eventType: 'map',
      highlightCoord: coordKey(goalDef.x, goalDef.y),
      summaryTh: `${actor.name} ใช้แผนที่ลับแอบส่อง "${goalDef.label}"`,
      privateResult: {
        kind: 'map',
        title: `ผลส่องแผนที่: ${goalDef.label}`,
        detail: isGold
          ? 'พบขุมทองคำอยู่ช่องนี้! เก็บไว้เป็นความลับหรือหลอกล่อตามบทบาทคุณ'
          : 'ช่องนี้เป็นแค่ก้อนหินเปล่า ไม่มีทองคำ',
        isGold,
      },
    };
  }

  // rockfall
  if (!payload.targetCoord) {
    throw new Error('กรุณาเลือกช่องอุโมงค์ที่จะถล่ม');
  }
  const key = coordKey(payload.targetCoord.x, payload.targetCoord.y);
  const tile = board[key];
  if (!tile || tile.isStart || tile.isGoal) {
    throw new Error('ไม่สามารถถล่มจุดเริ่มต้นหรือการ์ดเป้าหมายได้');
  }
  delete board[key];
  return {
    eventType: 'rockfall',
    highlightCoord: key,
    summaryTh: `${actor.name} ทิ้งหินถล่มทำลายอุโมงค์บนกระดาน!`,
  };
}

function applyJailOrFreeAction(
  ctx: ActionExecutionContext
): ActionHandlerOutput {
  const { def, actor, target, actorUpdates, targetUpdates } = ctx;

  if (def.actionType === 'jail') {
    if (!target || target.id === actor.id) {
      throw new Error('กรุณาเลือกผู้เล่นคนอื่นที่จะขังกรง');
    }
    if (target.sabJailed) {
      throw new Error(`${target.name} ติดกรงอยู่แล้ว`);
    }
    targetUpdates.sabJailed = true;
    return {
      eventType: 'jail',
      summaryTh: `${actor.name} ขังกรง ${target.name}! ห้ามวางอุโมงค์และอดทองจนกว่าจะถูกปล่อย`,
    };
  }

  // free_jail
  if (!target) throw new Error('กรุณาเลือกผู้เล่นที่จะปลดปล่อย');
  if (!target.sabJailed) {
    throw new Error(`${target.name} ไม่ได้ติดกรงอยู่`);
  }
  if (target.id === actor.id) {
    actorUpdates.sabJailed = false;
  } else {
    targetUpdates.sabJailed = false;
  }
  return {
    eventType: 'free_jail',
    summaryTh:
      target.id === actor.id
        ? `${actor.name} ไขกุญแจปลดปล่อยตัวเองออกจากกรง!`
        : `${actor.name} ช่วยปลดปล่อย ${target.name} ออกจากกรง!`,
  };
}

function applyRoleOrHandSwapAction(
  ctx: ActionExecutionContext
): ActionHandlerOutput {
  const {
    def,
    actor,
    target,
    actorHand,
    deck,
    unusedRoles,
    activeRoles,
    eventId,
    nowIso,
    actorUpdates,
    targetUpdates,
    handsById,
  } = ctx;

  if (def.actionType === 'inspect') {
    if (!target || target.id === actor.id) {
      throw new Error('กรุณาเลือกผู้เล่นคนอื่นที่จะส่องบทบาท');
    }
    const targetRole = (target.role as SabRoleId) || 'sab_digger_blue';
    actorUpdates.sabInspectedRoles = {
      ...(actor.sabInspectedRoles || {}),
      [target.id]: targetRole,
    };
    return {
      eventType: 'inspect',
      summaryTh: `${actor.name} แอบตรวจสอบบทบาทลับของ ${target.name}!`,
      privateResult: {
        kind: 'inspect',
        title: `บทบาทลับของ ${target.name}`,
        detail: 'ข้อมูลนี้เห็นเฉพาะเครื่องของคุณเท่านั้น',
        roleId: targetRole,
      },
    };
  }

  if (def.actionType === 'swap_hats') {
    if (!target) throw new Error('กรุณาเลือกผู้เล่นที่จะสลับหมวก');
    if (unusedRoles.length === 0) {
      throw new Error('ไม่มีการ์ดบทบาทสำรองเหลือในกองแล้ว');
    }
    const oldRole = (target.role as SabRoleId) || 'sab_digger_blue';
    const { newRole, nextUnusedRoles } = pickDistinctSwapRole(
      oldRole,
      unusedRoles,
      activeRoles
    );
    unusedRoles.splice(0, unusedRoles.length, ...nextUnusedRoles);

    const swapNotice = {
      eventId,
      byPlayerId: actor.id,
      byPlayerName: actor.name,
      previousRole: oldRole,
      newRole,
      timestamp: nowIso,
    };

    let privateResult: SabPrivateActionResult | undefined;
    if (target.id === actor.id) {
      actorUpdates.role = newRole;
      actorUpdates.sabRoleSwapNotice = swapNotice;
      privateResult = {
        kind: 'swap_hats',
        title: 'คุณเปลี่ยนบทบาทใหม่แล้ว!',
        detail: 'บทบาทของคุณถูกสุ่มสลับใหม่แล้ว ปรับแผนการขุดทันที',
        roleId: newRole,
      };
    } else {
      targetUpdates.role = newRole;
      targetUpdates.sabRoleSwapNotice = swapNotice;
    }

    return {
      eventType: 'swap_hats',
      summaryTh:
        target.id === actor.id
          ? `${actor.name} สลับหมวกเปลี่ยนบทบาทลับของตัวเอง!`
          : `${actor.name} ใช้การ์ดสลับหมวก เปลี่ยนบทบาทลับของ ${target.name}!`,
      privateResult,
    };
  }

  // swap_hands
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

  return {
    eventType: 'swap_hands',
    summaryTh: `${actor.name} สลับไพ่บนมือทั้งหมดกับ ${target.name}!`,
    skipStandardDraw: true,
  };
}

function applyTheftOrHandsOffAction(
  ctx: ActionExecutionContext
): ActionHandlerOutput {
  const { def, actor, target, actorUpdates, targetUpdates } = ctx;

  if (def.actionType === 'theft') {
    if (actor.sabHasTheft) {
      throw new Error('คุณมีการ์ดลอบขโมยทองวางอยู่หน้าตัวแล้ว');
    }
    actorUpdates.sabHasTheft = true;
    return {
      eventType: 'theft',
      summaryTh: `${actor.name} วางการ์ด "ลอบขโมยทอง" ไว้หน้าตัวเอง เตรียมฉกทองตอนจบรอบ!`,
    };
  }

  // hands_off
  if (!target || target.id === actor.id) {
    throw new Error('กรุณาเลือกผู้เล่นที่มีการ์ดลอบขโมยทอง');
  }
  if (!target.sabHasTheft) {
    throw new Error(`${target.name} ไม่มีการ์ดลอบขโมยทองวางอยู่`);
  }
  targetUpdates.sabHasTheft = false;
  return {
    eventType: 'hands_off',
    summaryTh: `${actor.name} ใช้ "มือห่างๆ ทองข้า!" ทำลายการ์ดขโมยทองของ ${target.name}!`,
  };
}

function dispatchActionCardEffect(
  ctx: ActionExecutionContext
): ActionHandlerOutput {
  switch (ctx.def.actionType) {
    case 'break_tool':
    case 'fix_tool':
      return applyBreakOrFixToolAction(ctx);
    case 'map':
    case 'rockfall':
      return applyMapOrRockfallAction(ctx);
    case 'jail':
    case 'free_jail':
      return applyJailOrFreeAction(ctx);
    case 'inspect':
    case 'swap_hats':
    case 'swap_hands':
      return applyRoleOrHandSwapAction(ctx);
    case 'theft':
    case 'hands_off':
      return applyTheftOrHandsOffAction(ctx);
    default:
      throw new Error('ไม่พบประเภทของคำสั่งการ์ดแอ็กชันนี้');
  }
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
  privateResult?: SabPrivateActionResult;
}> {
  await ensureAuthUser();
  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const allPlayerIds = playersSnap.docs.map((d) => d.id);

  let privateResult: SabPrivateActionResult | undefined;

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
    const unusedRoles = [...(room.sabUnusedRoles || [])] as SabRoleId[];
    const target = payload.targetPlayerId
      ? players.find((p) => p.id === payload.targetPlayerId)
      : undefined;

    const actorUpdates: Record<string, unknown> = {};
    const targetUpdates: Record<string, unknown> = {};
    const handsById: Record<string, string[]> = {};
    for (const p of players) {
      handsById[p.id] = p.sabHand || [];
    }

    const activeRoles = computeSaboteurRolePoolBreakdown(
      players.length,
      resolveSabRoleConfig(room)
    ).activeRoles;
    const nowIso = new Date().toISOString();
    const actionEventId = `evt_act_${Date.now()}`;

    const actionOutcome = dispatchActionCardEffect({
      def,
      actor,
      target,
      payload,
      actorHand,
      deck,
      board,
      unusedRoles,
      activeRoles,
      eventId: actionEventId,
      nowIso,
      actorUpdates,
      targetUpdates,
      handsById,
    });

    if (actionOutcome.privateResult) {
      privateResult = actionOutcome.privateResult;
    }

    if (!actionOutcome.skipStandardDraw) {
      if (deck.length > 0) {
        actorHand.push(deck.shift()!);
      }
      actorUpdates.sabHand = actorHand;
      handsById[actor.id] = actorHand;
    }

    tx.update(doc(db, 'rooms', roomId, 'players', actor.id), actorUpdates);
    if (
      target &&
      target.id !== actor.id &&
      Object.keys(targetUpdates).length > 0
    ) {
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
          ...(target ? { targetId: target.id, targetName: target.name } : {}),
          summaryTh: `${actionOutcome.summaryTh} — ไพ่หมดกอง! ${endData.scoreOut.winnerSummaryTh}`,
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
        sabDraftSelection: null,
        sabTurnIndex: nextOutcome.nextTurnIndex,
        sabCurrentPlayerId: nextOutcome.nextPlayerId,
        sabLastEvent: {
          id: actionEventId,
          type: actionOutcome.eventType,
          actorId: actor.id,
          actorName: actor.name,
          ...(target ? { targetId: target.id, targetName: target.name } : {}),
          ...(actionOutcome.highlightCoord
            ? { highlightCoord: actionOutcome.highlightCoord }
            : {}),
          summaryTh: actionOutcome.summaryTh,
          timestamp: nowIso,
        },
        ...buildRoomActivityTimestamps(),
      });
    }
  });

  return { privateResult };
}
