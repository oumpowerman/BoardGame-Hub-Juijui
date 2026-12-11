import {
  DeadLastShowdownChoice,
  drawGoldBars,
} from '../data/deadLastData';

export type DeadLastEliminationReason =
  | 'majority_target'
  | 'minority_vote'
  | 'failed_ambush'
  | 'ambush_revenge'
  | 'no_vote';

export interface DeadLastEliminationEntry {
  playerId: string;
  reason: DeadLastEliminationReason;
}

export interface DeadLastAmbusherEntry {
  ambusherId: string;
  voterIds: string[];
}

export interface DeadLastVoteResolution {
  votes: Record<string, string>;
  tally: Record<string, number>;
  topVoteCount: number;
  targetIds: string[];
  successfulAmbushers: DeadLastAmbusherEntry[];
  eliminated: DeadLastEliminationEntry[];
  survivorsBeforeRevenge: string[];
  summaryTh: string;
}

export interface DeadLastShowdownOutcome {
  finalistAId: string;
  choiceA: DeadLastShowdownChoice;
  finalistBId: string;
  choiceB: DeadLastShowdownChoice;
  payouts: Record<string, number[]>;
  consolationPayouts: Record<string, number[]>;
  remainingCenterPot: number[];
  remainingDeck: number[];
  isDoubleSteal: boolean;
  summaryTh: string;
}

export interface DeadLastVictoryCheck {
  status: 'continue' | 'winner' | 'tiebreaker';
  winnerId?: string;
  tiedIds?: string[];
  maxScore: number;
}

export function getEliminationReasonLabelTh(
  reason: DeadLastEliminationReason
): string {
  switch (reason) {
    case 'majority_target':
      return 'ถูกโหวตเสียงข้างมากกำจัด';
    case 'minority_vote':
      return 'โหวตเสียงข้างน้อย (ไม่ตรงเป้าหลัก)';
    case 'failed_ambush':
      return 'เปิด Ambush พลาด (ไม่มีใครรุมโหวต)';
    case 'ambush_revenge':
      return 'ถูกเป้าหมายซุ่ม Ambush สวนกลับ!';
    case 'no_vote':
      return 'ไม่ได้ส่งการ์ดโหวตทันเวลา';
  }
}

/**
 * Resolves a Dead Last voting turn strictly according to official Smirk & Dagger rules:
 * 1. Highest-voted player(s) become the Target(s).
 * 2. Target who played AMBUSH survives and triggers Ambush Revenge against one of their voters.
 * 3. Target who did NOT play AMBUSH is eliminated.
 * 4. Non-target who played AMBUSH is eliminated (paranoia backfire).
 * 5. Non-target who did NOT vote for a Target is eliminated (minority vote).
 */
export function resolveDeadLastVotes(
  aliveIds: string[],
  submittedVotes: Record<string, string>,
  playerNames: Record<string, string>
): DeadLastVoteResolution {
  if (aliveIds.length === 0) {
    return {
      votes: {},
      tally: {},
      topVoteCount: 0,
      targetIds: [],
      successfulAmbushers: [],
      eliminated: [],
      survivorsBeforeRevenge: [],
      summaryTh: 'ไม่มีผู้รอดชีวิตในเทิร์นนี้',
    };
  }
  const aliveSet = new Set(aliveIds);
  const votes: Record<string, string> = {};
  const tally: Record<string, number> = {};

  for (const pid of aliveIds) {
    tally[pid] = 0;
    const raw = submittedVotes[pid];
    votes[pid] = raw && (raw === 'AMBUSH' || aliveSet.has(raw)) ? raw : 'NONE';
  }

  for (const pid of aliveIds) {
    const pick = votes[pid];
    if (pick !== 'AMBUSH' && pick !== 'NONE' && aliveSet.has(pick)) {
      tally[pick] = (tally[pick] || 0) + 1;
    }
  }

  const topVoteCount = Math.max(0, ...Object.values(tally));

  // Edge case: nobody voted for anyone (all played Ambush or timed out)
  if (topVoteCount === 0) {
    const eliminated: DeadLastEliminationEntry[] = aliveIds.map((pid) => ({
      playerId: pid,
      reason: votes[pid] === 'AMBUSH' ? 'failed_ambush' : 'no_vote',
    }));
    return {
      votes,
      tally,
      topVoteCount: 0,
      targetIds: [],
      successfulAmbushers: [],
      eliminated,
      survivorsBeforeRevenge: [],
      summaryTh:
        'ไม่มีใครโหวตเป้าหมายเลย! ทุกคนเปิด Ambush พลาดหรือหมดเวลา ตกรอบทั้งหมด!',
    };
  }

  const targetIds = aliveIds.filter((pid) => tally[pid] === topVoteCount);
  const targetSet = new Set(targetIds);

  const eliminated: DeadLastEliminationEntry[] = [];
  const successfulAmbushers: DeadLastAmbusherEntry[] = [];
  const survivorsBeforeRevenge: string[] = [];

  for (const pid of aliveIds) {
    const pick = votes[pid];
    if (targetSet.has(pid)) {
      if (pick === 'AMBUSH') {
        const votersForTarget = aliveIds.filter((vId) => votes[vId] === pid);
        successfulAmbushers.push({
          ambusherId: pid,
          voterIds: votersForTarget,
        });
        survivorsBeforeRevenge.push(pid);
      } else {
        eliminated.push({ playerId: pid, reason: 'majority_target' });
      }
    } else if (pick === 'AMBUSH') {
      eliminated.push({ playerId: pid, reason: 'failed_ambush' });
    } else if (pick === 'NONE') {
      eliminated.push({ playerId: pid, reason: 'no_vote' });
    } else if (!targetSet.has(pick)) {
      eliminated.push({ playerId: pid, reason: 'minority_vote' });
    } else {
      survivorsBeforeRevenge.push(pid);
    }
  }

  const survivorSet = new Set(survivorsBeforeRevenge);
  const filteredAmbushers = successfulAmbushers
    .map((a) => ({
      ...a,
      voterIds: a.voterIds.filter((vid) => survivorSet.has(vid)),
    }))
    .filter((a) => a.voterIds.length > 0);

  const targetLabel = targetIds
    .map((id) => playerNames[id] || 'ผู้เล่น')
    .join(' และ ');

  let summaryTh = '';
  if (filteredAmbushers.length > 0) {
    const ambNames = filteredAmbushers
      .map((a) => playerNames[a.ambusherId] || 'ผู้เล่น')
      .join(' และ ');
    summaryTh = `หักมุม! ${ambNames} รู้ทันเปิด AMBUSH รอดตายสำเร็จ และกำลังเลือกสวนกลับคนที่โหวต!`;
  } else if (successfulAmbushers.length > 0) {
    const ambNames = successfulAmbushers
      .map((a) => playerNames[a.ambusherId] || 'ผู้เล่น')
      .join(' และ ');
    summaryTh = `หักมุม! ${ambNames} รอดตายด้วย AMBUSH และผู้โหวตทั้งหมดตกรอบไปพร้อมกันแล้ว!`;
  } else {
    const minorityCount = eliminated.filter(
      (e) => e.reason === 'minority_vote' || e.reason === 'failed_ambush'
    ).length;
    summaryTh =
      minorityCount > 0
        ? `เสียงข้างมากเล็ง ${targetLabel} (${topVoteCount} โหวต) กำจัดเป้าหมายพร้อมคนโหวตหลุดวงอีก ${minorityCount} คน!`
        : `เสียงข้างมากพร้อมใจกำจัด ${targetLabel} (${topVoteCount} โหวต)!`;
  }

  return {
    votes,
    tally,
    topVoteCount,
    targetIds,
    successfulAmbushers: filteredAmbushers,
    eliminated,
    survivorsBeforeRevenge,
    summaryTh,
  };
}

/**
 * Resolves the 2-player Final Showdown Prisoner's Dilemma over the Center Gold Pot.
 */
export function resolveDeadLastShowdown(
  finalistAId: string,
  choiceA: DeadLastShowdownChoice,
  finalistBId: string,
  choiceB: DeadLastShowdownChoice,
  centerPot: number[],
  allPlayerIds: string[],
  currentDeck: number[],
  playerNames: Record<string, string>,
  isTiebreaker = false
): DeadLastShowdownOutcome {
  const pot = [...centerPot];
  let deck = [...currentDeck];
  const payouts: Record<string, number[]> = {
    [finalistAId]: [],
    [finalistBId]: [],
  };
  const consolationPayouts: Record<string, number[]> = {};
  let remainingCenterPot: number[] = [];
  let isDoubleSteal = false;
  let summaryTh = '';

  const nameA = playerNames[finalistAId] || 'ผู้เล่น A';
  const nameB = playerNames[finalistBId] || 'ผู้เล่น B';

  if (choiceA === 'share' && choiceB === 'share') {
    const eachCount = Math.floor(pot.length / 2);
    payouts[finalistAId] = pot.slice(0, eachCount);
    payouts[finalistBId] = pot.slice(eachCount, eachCount * 2);
    remainingCenterPot = pot.slice(eachCount * 2);
    summaryTh = `จับมือสงบศึก! ${nameA} และ ${nameB} เลือกแบ่งทองทั้งคู่ รับไปคนละ ${eachCount} แท่ง!`;
  } else if (choiceA === 'steal' && choiceB === 'share') {
    payouts[finalistAId] = pot;
    payouts[finalistBId] = [];
    summaryTh = `หักหลังเต็มข้อ! ${nameA} เลือกชิงคนเดียว กวาดทองทั้ง ${pot.length} แท่ง ขณะที่ ${nameB} มือเปล่า!`;
  } else if (choiceA === 'share' && choiceB === 'steal') {
    payouts[finalistAId] = [];
    payouts[finalistBId] = pot;
    summaryTh = `หักหลังเต็มข้อ! ${nameB} เลือกชิงคนเดียว กวาดทองทั้ง ${pot.length} แท่ง ขณะที่ ${nameA} มือเปล่า!`;
  } else if (choiceA === 'steal' && choiceB === 'steal') {
    isDoubleSteal = true;
    remainingCenterPot = pot;
    if (isTiebreaker) {
      summaryTh = `โลภชนกันในรอบไทเบรกเกอร์! ${nameA} และ ${nameB} ชิงทองชนกัน อดทั้งคู่! ทอง ${pot.length} แท่งค้างกอง (ไม่มีทองปลอบใจสำหรับคนนอกรอบตัดสิน)`;
    } else {
      const others = allPlayerIds.filter(
        (id) => id !== finalistAId && id !== finalistBId
      );
      for (const oid of others) {
        const res = drawGoldBars(deck, 1);
        deck = res.remainingDeck;
        consolationPayouts[oid] = res.drawn;
      }
      summaryTh = `โลภชนกันพังทั้งคู่! ${nameA} และ ${nameB} ชิงทองชนกัน อดทั้งสองคน! ทอง ${pot.length} แท่งค้างกอง และเพื่อนที่ตกรอบรับคนละ 1 แท่ง!`;
    }
  } else if (choiceA === 'grab' && choiceB === 'grab') {
    if (pot.length >= 2) {
      payouts[finalistAId] = [pot[0]];
      payouts[finalistBId] = [pot[1]];
      remainingCenterPot = pot.slice(2);
      summaryTh = `ชิ่งคู่! ${nameA} และ ${nameB} ต่างคว้าทองคนละ 1 แท่งหนี ทองที่เหลืออีก ${remainingCenterPot.length} แท่งค้างไว้รอบหน้า!`;
    } else if (pot.length === 1) {
      payouts[finalistAId] = [pot[0]];
      remainingCenterPot = [];
      summaryTh = `ชิ่งคู่แต่กองกลางเหลือเพียง 1 แท่ง! ${nameA} คว้าทองแท่งสุดท้ายไป ส่วน ${nameB} มือเปล่า!`;
    } else {
      remainingCenterPot = [];
      summaryTh = `ชิ่งคู่แต่กองกลางไม่มีทองเหลือให้คว้า!`;
    }
  } else if (choiceA === 'grab') {
    // A grabbed 1, B gets all remaining (whether B chose share or steal)
    payouts[finalistAId] = pot.slice(0, 1);
    payouts[finalistBId] = pot.slice(1);
    summaryTh = `${nameA} คว้าทอง 1 แท่งหนีเอาตัวรอด ส่วน ${nameB} กวาดทองที่เหลือทั้งหมด ${payouts[finalistBId].length} แท่ง!`;
  } else {
    // B grabbed 1, A gets all remaining
    payouts[finalistBId] = pot.slice(0, 1);
    payouts[finalistAId] = pot.slice(1);
    summaryTh = `${nameB} คว้าทอง 1 แท่งหนีเอาตัวรอด ส่วน ${nameA} กวาดทองที่เหลือทั้งหมด ${payouts[finalistAId].length} แท่ง!`;
  }

  return {
    finalistAId,
    choiceA,
    finalistBId,
    choiceB,
    payouts,
    consolationPayouts,
    remainingCenterPot,
    remainingDeck: deck,
    isDoubleSteal,
    summaryTh,
  };
}

/**
 * Checks whether someone has reached or exceeded targetScore (15 for 4-9p, 12 for 10-12p).
 */
export function evaluateDeadLastVictory(
  scores: Record<string, number>,
  targetScore: number
): DeadLastVictoryCheck {
  const entries = Object.entries(scores);
  if (entries.length === 0) {
    return { status: 'continue', maxScore: 0 };
  }
  const maxScore = Math.max(...entries.map(([, s]) => s));
  if (maxScore < targetScore) {
    return { status: 'continue', maxScore };
  }
  const topIds = entries
    .filter(([, s]) => s === maxScore)
    .map(([id]) => id);

  if (topIds.length === 1) {
    return { status: 'winner', winnerId: topIds[0], maxScore };
  }
  return { status: 'tiebreaker', tiedIds: topIds, maxScore };
}

/**
 * Pure multi-ambusher revenge step: eliminates a valid living voter and prunes any other
 * pending ambushers whose eligible living voter lists become empty (preventing softlocks).
 */
export function resolveDeadLastAmbushRevengeStep(params: {
  aliveIds: string[];
  pendingAmbushers: DeadLastAmbusherEntry[];
  ambusherId: string;
  victimId: string;
}): {
  valid: boolean;
  nextAliveIds: string[];
  remainingPending: DeadLastAmbusherEntry[];
  nextStatus: 'dl_ambush_revenge' | 'dl_vote_reveal';
} {
  const { aliveIds, pendingAmbushers, ambusherId, victimId } = params;
  const myEntry = pendingAmbushers.find((a) => a.ambusherId === ambusherId);
  if (!myEntry) {
    return {
      valid: false,
      nextAliveIds: aliveIds,
      remainingPending: pendingAmbushers,
      nextStatus: pendingAmbushers.length > 0 ? 'dl_ambush_revenge' : 'dl_vote_reveal',
    };
  }
  const eligibleVoters = myEntry.voterIds.filter((vid) =>
    aliveIds.includes(vid)
  );
  if (!eligibleVoters.includes(victimId)) {
    return {
      valid: false,
      nextAliveIds: aliveIds,
      remainingPending: pendingAmbushers,
      nextStatus: pendingAmbushers.length > 0 ? 'dl_ambush_revenge' : 'dl_vote_reveal',
    };
  }

  const nextAliveIds = aliveIds.filter((id) => id !== victimId);
  const remainingPending = pendingAmbushers
    .filter((a) => a.ambusherId !== ambusherId)
    .map((a) => ({
      ...a,
      voterIds: a.voterIds.filter((vid) => nextAliveIds.includes(vid)),
    }))
    .filter((a) => a.voterIds.length > 0);

  return {
    valid: true,
    nextAliveIds,
    remainingPending,
    nextStatus:
      remainingPending.length > 0 ? 'dl_ambush_revenge' : 'dl_vote_reveal',
  };
}

/**
 * Counts how many living players have locked their card for the active Dead Last phase
 * (`dlVoteTargetId` during collusion, `dlShowdownChoice` during Final Showdown).
 */
export function countDeadLastPhaseLocks(
  status: string,
  livingPlayers: ReadonlyArray<{
    dlVoteTargetId?: string | null;
    dlShowdownChoice?: string | null;
  }>
): number {
  if (status === 'dl_showdown') {
    return livingPlayers.filter((p) => Boolean(p.dlShowdownChoice)).length;
  }
  return livingPlayers.filter((p) => Boolean(p.dlVoteTargetId)).length;
}

/**
 * Finds the first pending ambusher controlled by bot/auto-seat that still has at least 1 living voter.
 */
export function pickPendingBotAmbusher<T extends { id: string }>(
  pendingAmbushers: ReadonlyArray<DeadLastAmbusherEntry>,
  aliveIds: ReadonlyArray<string>,
  players: ReadonlyArray<T>,
  isAutoControlled: (player: T) => boolean
): { ambusher: T; entry: DeadLastAmbusherEntry } | null {
  const aliveSet = new Set(aliveIds);
  for (const entry of pendingAmbushers) {
    const hasLivingVoter = entry.voterIds.some((vid) => aliveSet.has(vid));
    if (!hasLivingVoter) continue;
    const player = players.find((p) => p.id === entry.ambusherId);
    if (player && isAutoControlled(player)) {
      return { ambusher: player, entry };
    }
  }
  return null;
}

/**
 * Resolves the authoritative Grand Champion player ID, preferring explicit `winnerId`
 * from room state before falling back to highest-scoring standing.
 */
export function resolveDeadLastChampionId(
  winnerId: string | undefined,
  players: ReadonlyArray<{ id: string }>,
  scores: Record<string, number>
): string | undefined {
  if (winnerId && players.some((p) => p.id === winnerId)) {
    return winnerId;
  }
  if (players.length === 0) return undefined;
  const sorted = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
  );
  return sorted[0]?.id;
}
