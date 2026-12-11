import {
  Transaction,
  collection,
  doc,
  getDocs,
} from '../../../services/roomPersistenceBridge';
import { db } from '../../config';
import { FirestorePlayer } from '../types';
import { buildRoomActivityTimestamps } from '../roomHelpers';
import {
  DEAD_LAST_COLORS,
  DEAD_LAST_GOLD_BARS_PER_ROUND,
  DeadLastCollusionDuration,
  drawGoldBars,
} from '../../../data/deadLastData';

export function computeDeadlineIso(seconds: number): string | null {
  if (!seconds || seconds <= 0) return null;
  return new Date(Date.now() + seconds * 1000).toISOString();
}

export function normalizeCollusionDuration(
  value: unknown
): DeadLastCollusionDuration {
  if (value === 0 || value === 60 || value === 90 || value === 120) {
    return value;
  }
  return 90;
}

export async function resolveRoomPlayerIds(
  roomId: string,
  knownPlayerIds?: string[]
): Promise<string[]> {
  if (knownPlayerIds && knownPlayerIds.length > 0) {
    return Array.from(new Set(knownPlayerIds));
  }
  const snap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  return snap.docs.map((d) => d.id);
}

export interface DeadLastRoundStageOptions {
  roundNumber: number;
  currentDeck: number[];
  carryoverPot: number[];
  existingScores: Record<string, number>;
  collusionDurationSeconds: DeadLastCollusionDuration;
  targetScore: number;
  assignFreshColors: boolean;
  eligibleAliveIds?: string[];
  isTiebreaker?: boolean;
  tiebreakerScore?: number;
}

/**
 * Stages a new Dead Last round (normal or 3-way+ tiebreaker) inside an active Firestore Transaction.
 * Official rule: ALWAYS draw 4 new face-down Gold Bars and stack them onto any carryover pot.
 */
export function applyDeadLastRoundInTransaction(
  tx: Transaction,
  roomId: string,
  players: FirestorePlayer[],
  options: DeadLastRoundStageOptions
): void {
  const ordered = [...players].sort((a, b) =>
    a.joinedAt.localeCompare(b.joinedAt)
  );
  const eligibleSet = options.eligibleAliveIds
    ? new Set(options.eligibleAliveIds)
    : null;
  const aliveIds = eligibleSet
    ? ordered.filter((p) => eligibleSet.has(p.id)).map((p) => p.id)
    : ordered.map((p) => p.id);

  // Balanced Dead Last rule: add 3 new face-down Gold Bars on top of any carryover pot
  const drawnRes = drawGoldBars(
    options.currentDeck,
    DEAD_LAST_GOLD_BARS_PER_ROUND
  );
  const deck = drawnRes.remainingDeck;
  const carryoverCount = options.carryoverPot.length;
  const centerPot = [...options.carryoverPot, ...drawnRes.drawn];

  const scores: Record<string, number> = { ...options.existingScores };

  ordered.forEach((p, idx) => {
    const colorId =
      options.assignFreshColors || !p.dlColorId
        ? DEAD_LAST_COLORS[idx % DEAD_LAST_COLORS.length].id
        : p.dlColorId;
    if (typeof scores[p.id] !== 'number') {
      scores[p.id] = p.dlScore ?? 0;
    }

    const isAliveThisRound = eligibleSet ? eligibleSet.has(p.id) : true;
    tx.update(doc(db, 'rooms', roomId, 'players', p.id), {
      dlColorId: colorId,
      dlAlive: isAliveThisRound,
      dlVoteTargetId: null,
      dlShowdownChoice: null,
      dlGoldCards: options.assignFreshColors ? [] : p.dlGoldCards || [],
      dlScore: scores[p.id] ?? 0,
      dlLastRoundGain: 0,
    });
  });

  const nowIso = new Date().toISOString();
  const potNote =
    carryoverCount > 0
      ? `ทบทองค้าง ${carryoverCount} + ใหม่ ${DEAD_LAST_GOLD_BARS_PER_ROUND} = ${centerPot.length} แท่ง`
      : `วางทองคำ ${centerPot.length} แท่งไว้กลางโต๊ะ`;

  const summaryTh = options.isTiebreaker
    ? `แต้มนำเสมอกัน ${aliveIds.length} คนที่ ${
        options.tiebreakerScore ?? options.targetScore
      } แต้ม! เปิดศึกไทเบรกเกอร์คัดออกเฉพาะกลุ่มผู้นำ (${potNote})`
    : `เริ่มรอบที่ ${options.roundNumber}! ${potNote} เป้าหมาย ${options.targetScore} แต้ม!`;

  tx.update(doc(db, 'rooms', roomId), {
    status: 'dl_collusion',
    winnerTeam: 'in_progress',
    dlTargetScore: options.targetScore,
    dlCollusionDurationSeconds: options.collusionDurationSeconds,
    dlRoundNumber: options.roundNumber,
    dlVoteTurnNumber: 1,
    dlGoldDeck: deck,
    dlCenterPot: centerPot,
    dlPhaseDeadline: computeDeadlineIso(options.collusionDurationSeconds),
    dlAliveIds: aliveIds,
    dlTurnStartAliveIds: aliveIds,
    dlPendingAmbushers: [],
    dlLastVoteResult: null,
    dlShowdownResult: null,
    dlRoundSummary: null,
    dlIsTiebreakerShowdown: Boolean(options.isTiebreaker),
    dlScores: scores,
    dlWinnerId: '',
    dlWinnerName: '',
    dlLastEvent: {
      id: `dl_start_${options.roundNumber}_${Date.now()}`,
      type: 'round_start',
      summaryTh,
      timestamp: nowIso,
    },
    ...buildRoomActivityTimestamps(),
  });
}
