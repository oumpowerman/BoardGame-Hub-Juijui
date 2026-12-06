import {
  CANONICAL_NIGHT_ORDER,
  WEREWOLF_ROLE_META,
  WerewolfCenterCard,
  WerewolfDiscussionMinutes,
  WerewolfGameState,
  WerewolfNightActionPayload,
  WerewolfNightLogEntry,
  WerewolfNightStepRole,
  WerewolfResolution,
  WerewolfRoleId,
  WerewolfSeatRoleState,
  WerewolfTeam,
  getRecommendedDeckForPlayerCount,
} from '../data/werewolfData';

export interface WerewolfPlayerRef {
  id: string;
  name: string;
  isFriendSeat?: boolean;
}

export interface WerewolfDeckValidation {
  valid: boolean;
  expectedCount: number;
  actualCount: number;
  errorTh: string | null;
}

export function validateWerewolfDeck(
  deck: WerewolfRoleId[],
  playerCount: number
): WerewolfDeckValidation {
  const expectedCount = playerCount + 3;
  if (playerCount < 3 || playerCount > 10) {
    return {
      valid: false,
      expectedCount,
      actualCount: deck.length,
      errorTh: 'เกมคืนหมาป่ารองรับผู้เล่น 3–10 คน',
    };
  }
  if (deck.length !== expectedCount) {
    const diff = expectedCount - deck.length;
    return {
      valid: false,
      expectedCount,
      actualCount: deck.length,
      errorTh:
        diff > 0
          ? `ขาดการ์ดอีก ${diff} ใบ (ต้องครบ ${expectedCount} ใบ)`
          : `การ์ดเกินมา ${Math.abs(diff)} ใบ (ต้องมีพอดี ${expectedCount} ใบ)`,
    };
  }
  const counts: Partial<Record<WerewolfRoleId, number>> = {};
  for (const roleId of deck) {
    counts[roleId] = (counts[roleId] ?? 0) + 1;
    const max = WEREWOLF_ROLE_META[roleId].maxCopies;
    if ((counts[roleId] ?? 0) > max) {
      return {
        valid: false,
        expectedCount,
        actualCount: deck.length,
        errorTh: `บทบาท ${WEREWOLF_ROLE_META[roleId].nameTh} เกินจำนวนสูงสุด (${max} ใบ)`,
      };
    }
  }
  return {
    valid: true,
    expectedCount,
    actualCount: deck.length,
    errorTh: null,
  };
}

export function buildNightQueue(
  deck: WerewolfRoleId[]
): WerewolfNightStepRole[] {
  const present = new Set<WerewolfRoleId>(deck);
  return CANONICAL_NIGHT_ORDER.filter((roleId) => present.has(roleId));
}

export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildDefaultLobbyWerewolfState(
  playerCount: number = 5,
  roundNumber: number = 0,
  discussionMinutes: WerewolfDiscussionMinutes = 5
): WerewolfGameState {
  return {
    roundNumber,
    selectedDeck: getRecommendedDeckForPlayerCount(playerCount),
    discussionMinutes,
    discussionEndsAt: null,
    centerCards: [],
    seatRoles: {},
    nightQueue: [],
    nightStepIndex: 0,
    nightStepStartedAt: null,
    nightLog: [],
    votes: {},
    resolution: null,
    eloRecorded: false,
    lastEventId: `ww_init_${Date.now()}`,
    lastEventSummaryTh: 'ตั้งโต๊ะคืนหมาป่าพร้อมแล้ว',
  };
}

export function createInitialWerewolfMatchState(
  players: WerewolfPlayerRef[],
  deck: WerewolfRoleId[],
  discussionMinutes: WerewolfDiscussionMinutes,
  nextRoundNumber: number,
  rng: () => number = Math.random
): WerewolfGameState {
  const validation = validateWerewolfDeck(deck, players.length);
  const effectiveDeck = validation.valid
    ? [...deck]
    : getRecommendedDeckForPlayerCount(players.length);

  const shuffled = shuffleArray(effectiveDeck, rng);
  const seatRoles: Record<string, WerewolfSeatRoleState> = {};

  players.forEach((player, idx) => {
    const role = shuffled[idx];
    const isBot = player.id.startsWith('bot_') || Boolean(player.isFriendSeat);
    seatRoles[player.id] = {
      playerId: player.id,
      playerName: player.name,
      initialRole: role,
      currentRole: role,
      hasPeekedDeal: isBot,
      hasActedNight: false,
      nightResultTh: '',
    };
  });

  const centerLabels: readonly [string, string, string] = [
    'กลางซ้าย',
    'กลางตรงกลาง',
    'กลางขวา',
  ];
  const centerCards: WerewolfCenterCard[] = ([0, 1, 2] as const).map(
    (slotIndex) => {
      const role = shuffled[players.length + slotIndex];
      return {
        slotIndex,
        labelTh: centerLabels[slotIndex],
        initialRole: role,
        currentRole: role,
      };
    }
  );

  const nightQueue = buildNightQueue(effectiveDeck);

  return {
    roundNumber: nextRoundNumber,
    selectedDeck: effectiveDeck,
    discussionMinutes,
    discussionEndsAt: null,
    centerCards,
    seatRoles,
    nightQueue,
    nightStepIndex: 0,
    nightStepStartedAt: null,
    nightLog: [],
    votes: {},
    resolution: null,
    eloRecorded: false,
    lastEventId: `ww_deal_r${nextRoundNumber}_${Date.now()}`,
    lastEventSummaryTh: `แจกการ์ดรอบที่ ${nextRoundNumber} เรียบร้อยแล้ว`,
  };
}

export function getActiveNightStepRole(
  state: WerewolfGameState
): WerewolfNightStepRole | null {
  if (
    state.nightStepIndex < 0 ||
    state.nightStepIndex >= state.nightQueue.length
  ) {
    return null;
  }
  return state.nightQueue[state.nightStepIndex] ?? null;
}

/**
 * Returns all seated players whose INITIAL role matches the active night step.
 * Official rule: wake-up order is determined strictly by initialRole.
 */
export function getActorsForNightRole(
  state: WerewolfGameState,
  roleId: WerewolfNightStepRole
): WerewolfSeatRoleState[] {
  return Object.values(state.seatRoles).filter(
    (seat) => seat.initialRole === roleId
  );
}

export interface PassiveRoleIntel {
  fellowWerewolves: WerewolfSeatRoleState[];
  isLoneWolf: boolean;
  allWerewolvesForMinion: WerewolfSeatRoleState[];
  fellowMasons: WerewolfSeatRoleState[];
  insomniacCurrentRole: WerewolfRoleId | null;
}

export function computePassiveRoleIntel(
  state: WerewolfGameState,
  actorUid: string
): PassiveRoleIntel {
  const allSeats = Object.values(state.seatRoles);
  const mySeat = state.seatRoles[actorUid];
  const allWerewolves = allSeats.filter((s) => s.initialRole === 'werewolf');
  const fellowWerewolves = allWerewolves.filter((s) => s.playerId !== actorUid);
  const fellowMasons = allSeats.filter(
    (s) => s.initialRole === 'mason' && s.playerId !== actorUid
  );

  return {
    fellowWerewolves,
    isLoneWolf:
      mySeat?.initialRole === 'werewolf' && fellowWerewolves.length === 0,
    allWerewolvesForMinion: allWerewolves,
    fellowMasons,
    insomniacCurrentRole: mySeat?.currentRole ?? null,
  };
}

export function applyWerewolfNightAction(
  state: WerewolfGameState,
  actorUid: string,
  action: WerewolfNightActionPayload
): WerewolfGameState {
  const activeRole = getActiveNightStepRole(state);
  const actorSeat = state.seatRoles[actorUid];
  if (!activeRole || !actorSeat || actorSeat.initialRole !== activeRole) {
    return state;
  }
  if (actorSeat.hasActedNight) {
    return state;
  }

  const nextSeatRoles: Record<string, WerewolfSeatRoleState> = {};
  for (const [uid, seat] of Object.entries(state.seatRoles)) {
    nextSeatRoles[uid] = { ...seat };
  }
  const nextCenterCards: WerewolfCenterCard[] = state.centerCards.map((c) => ({
    ...c,
  }));
  const nextNightLog: WerewolfNightLogEntry[] = [...state.nightLog];

  const actor = nextSeatRoles[actorUid];
  const intel = computePassiveRoleIntel(state, actorUid);
  let privateSummaryTh = '';
  let logSummaryTh = '';

  switch (activeRole) {
    case 'werewolf': {
      if (action.type === 'werewolf_peek_center' && intel.isLoneWolf) {
        const center = nextCenterCards[action.centerIndex];
        const centerMeta = WEREWOLF_ROLE_META[center.currentRole];
        privateSummaryTh = `หมาป่าโดดเดี่ยวแอบดูกองกลางใบที่ ${
          action.centerIndex + 1
        } (${center.labelTh}): พบ ${centerMeta.emoji} ${centerMeta.nameTh}`;
        logSummaryTh = `${actor.playerName} (หมาป่าโดดเดี่ยว) แอบดูกองกลางใบที่ ${
          action.centerIndex + 1
        } พบ ${centerMeta.nameTh}`;
      } else if (intel.fellowWerewolves.length > 0) {
        const names = intel.fellowWerewolves
          .map((w) => w.playerName)
          .join(', ');
        privateSummaryTh = `พวกพ้องหมาป่าของคุณคือ: ${names}`;
        logSummaryTh = `${actor.playerName} (มนุษย์หมาป่า) สบตากับหมาป่าพวกพ้อง (${names})`;
      } else {
        privateSummaryTh = 'คุณเป็นมนุษย์หมาป่าเพียงคนเดียวในวงนี้';
        logSummaryTh = `${actor.playerName} (มนุษย์หมาป่า) ตื่นขึ้นแต่ไม่เลือกดูกองกลาง`;
      }
      break;
    }

    case 'minion': {
      if (intel.allWerewolvesForMinion.length > 0) {
        const names = intel.allWerewolvesForMinion
          .map((w) => w.playerName)
          .join(', ');
        privateSummaryTh = `มนุษย์หมาป่าในวงนี้คือ: ${names}`;
        logSummaryTh = `${actor.playerName} (ลูกสมุน) เห็นว่ามนุษย์หมาป่าคือ ${names}`;
      } else {
        privateSummaryTh =
          'ไม่มีมนุษย์หมาป่าในวงเลย! (หมาป่าอยู่กองกลางหมด — ต้องหลอกให้ชาวบ้านโหวตใครสักคนที่ไม่ใช่คุณ)';
        logSummaryTh = `${actor.playerName} (ลูกสมุน) ตื่นขึ้นและพบว่าไม่มีหมาป่าในวงผู้เล่น`;
      }
      break;
    }

    case 'mason': {
      if (intel.fellowMasons.length > 0) {
        const names = intel.fellowMasons.map((m) => m.playerName).join(', ');
        privateSummaryTh = `คู่หูช่างหินของคุณคือ: ${names}`;
        logSummaryTh = `${actor.playerName} (ช่างหิน) พบคู่หูช่างหินคือ ${names}`;
      } else {
        privateSummaryTh = 'ไม่พบช่างหินคนอื่น (ช่างหินอีกใบอยู่กองกลาง)';
        logSummaryTh = `${actor.playerName} (ช่างหิน) ตื่นคนเดียว (อีกใบอยู่กองกลาง)`;
      }
      break;
    }

    case 'seer': {
      if (action.type === 'seer_peek_player') {
        const target = nextSeatRoles[action.targetPlayerId];
        if (!target || target.playerId === actorUid) return state;
        const targetMeta = WEREWOLF_ROLE_META[target.currentRole];
        privateSummaryTh = `ส่องการ์ดของ ${target.playerName}: พบ ${targetMeta.emoji} ${targetMeta.nameTh}`;
        logSummaryTh = `${actor.playerName} (นักพยากรณ์) ส่องการ์ดของ ${target.playerName} พบ ${targetMeta.nameTh}`;
      } else if (action.type === 'seer_peek_centers') {
        const [idxA, idxB] = action.centerIndices;
        if (idxA === idxB) return state;
        const cardA = nextCenterCards[idxA];
        const cardB = nextCenterCards[idxB];
        const metaA = WEREWOLF_ROLE_META[cardA.currentRole];
        const metaB = WEREWOLF_ROLE_META[cardB.currentRole];
        privateSummaryTh = `ส่องกองกลาง 2 ใบ: ใบที่ ${idxA + 1} คือ ${
          metaA.emoji
        } ${metaA.nameTh} · ใบที่ ${idxB + 1} คือ ${metaB.emoji} ${
          metaB.nameTh
        }`;
        logSummaryTh = `${actor.playerName} (นักพยากรณ์) ส่องกองกลางใบที่ ${
          idxA + 1
        } (${metaA.nameTh}) และใบที่ ${idxB + 1} (${metaB.nameTh})`;
      } else {
        privateSummaryTh = 'ข้ามการส่องการ์ด';
        logSummaryTh = `${actor.playerName} (นักพยากรณ์) ข้ามการส่องการ์ด`;
      }
      break;
    }

    case 'robber': {
      if (action.type === 'robber_swap') {
        const target = nextSeatRoles[action.targetPlayerId];
        if (!target || target.playerId === actorUid) return state;
        const stolenRole = target.currentRole;
        const myOldRole = actor.currentRole;
        actor.currentRole = stolenRole;
        target.currentRole = myOldRole;
        const stolenMeta = WEREWOLF_ROLE_META[stolenRole];
        privateSummaryTh = `ขโมยการ์ดจาก ${target.playerName} สำเร็จ! ตอนนี้คุณคือ ${stolenMeta.emoji} ${stolenMeta.nameTh} (${stolenMeta.teamLabelTh})`;
        logSummaryTh = `${actor.playerName} (โจร) สลับการ์ดกับ ${target.playerName} และได้บทบาท ${stolenMeta.nameTh}`;
      } else {
        privateSummaryTh = 'คุณเลือกไม่ขโมยการ์ดใคร (ยังคงเป็นโจรฝั่งชาวบ้าน)';
        logSummaryTh = `${actor.playerName} (โจร) เลือกไม่สลับการ์ดกับใคร`;
      }
      break;
    }

    case 'troublemaker': {
      if (action.type === 'troublemaker_swap') {
        const seatA = nextSeatRoles[action.targetAId];
        const seatB = nextSeatRoles[action.targetBId];
        if (
          !seatA ||
          !seatB ||
          seatA.playerId === seatB.playerId ||
          seatA.playerId === actorUid ||
          seatB.playerId === actorUid
        ) {
          return state;
        }
        const temp = seatA.currentRole;
        seatA.currentRole = seatB.currentRole;
        seatB.currentRole = temp;
        privateSummaryTh = `สลับการ์ดระหว่าง ${seatA.playerName} กับ ${seatB.playerName} เรียบร้อยแล้ว!`;
        logSummaryTh = `${actor.playerName} (ตัวป่วน) สลับการ์ดของ ${seatA.playerName} กับ ${seatB.playerName}`;
      } else {
        privateSummaryTh = 'คุณเลือกไม่สลับการ์ดใครในคืนนี้';
        logSummaryTh = `${actor.playerName} (ตัวป่วน) เลือกไม่สลับการ์ดใคร`;
      }
      break;
    }

    case 'drunk': {
      if (action.type !== 'drunk_swap_center') return state;
      const center = nextCenterCards[action.centerIndex];
      const temp = actor.currentRole;
      actor.currentRole = center.currentRole;
      center.currentRole = temp;
      privateSummaryTh = `สลับการ์ดของคุณกับกองกลางใบที่ ${
        action.centerIndex + 1
      } (${center.labelTh}) แล้ว — แต่คุณเมาจนจำไม่ได้ว่าหยิบใบไหนมา!`;
      logSummaryTh = `${actor.playerName} (ขี้เมา) สลับการ์ดตัวเองกับกองกลางใบที่ ${
        action.centerIndex + 1
      } (กลายเป็น ${WEREWOLF_ROLE_META[actor.currentRole].nameTh})`;
      break;
    }

    case 'insomniac': {
      const finalMeta = WEREWOLF_ROLE_META[actor.currentRole];
      const wasSwapped = actor.currentRole !== actor.initialRole;
      privateSummaryTh = wasSwapped
        ? `การ์ดของคุณถูกเปลี่ยน! ตอนนี้คุณคือ ${finalMeta.emoji} ${finalMeta.nameTh} (${finalMeta.teamLabelTh})`
        : `การ์ดของคุณยังเป็นใบเดิม: ${finalMeta.emoji} ${finalMeta.nameTh}`;
      logSummaryTh = `${actor.playerName} (คนนอนไม่หลับ) เช็กการ์ดท้ายคืนพบว่าตัวเองคือ ${finalMeta.nameTh}`;
      break;
    }
  }

  actor.hasActedNight = true;
  actor.nightResultTh = privateSummaryTh;

  nextNightLog.push({
    id: `nl_${activeRole}_${actorUid}_${Date.now()}`,
    roleId: activeRole,
    actorId: actorUid,
    actorName: actor.playerName,
    summaryTh: logSummaryTh,
    timestamp: new Date().toISOString(),
  });

  return {
    ...state,
    seatRoles: nextSeatRoles,
    centerCards: nextCenterCards,
    nightLog: nextNightLog,
  };
}

export function isCurrentNightStepComplete(state: WerewolfGameState): boolean {
  const activeRole = getActiveNightStepRole(state);
  if (!activeRole) return true;
  const actors = getActorsForNightRole(state, activeRole);
  if (actors.length === 0) return false; // Center-card bluff slot advances via timer
  return actors.every((a) => a.hasActedNight);
}

export function buildBotNightAction(
  state: WerewolfGameState,
  botUid: string,
  rng: () => number = Math.random
): WerewolfNightActionPayload {
  const activeRole = getActiveNightStepRole(state);
  const others = Object.values(state.seatRoles).filter(
    (s) => s.playerId !== botUid
  );
  const randCenter = (): 0 | 1 | 2 => (Math.floor(rng() * 3) % 3) as 0 | 1 | 2;

  switch (activeRole) {
    case 'werewolf': {
      const intel = computePassiveRoleIntel(state, botUid);
      if (intel.isLoneWolf) {
        return { type: 'werewolf_peek_center', centerIndex: randCenter() };
      }
      return { type: 'acknowledge' };
    }
    case 'minion':
    case 'mason':
    case 'insomniac':
      return { type: 'acknowledge' };
    case 'seer': {
      if (rng() < 0.65 && others.length > 0) {
        const pick = others[Math.floor(rng() * others.length)];
        return { type: 'seer_peek_player', targetPlayerId: pick.playerId };
      }
      const pairs: Array<[0 | 1 | 2, 0 | 1 | 2]> = [
        [0, 1],
        [1, 2],
        [0, 2],
      ];
      return {
        type: 'seer_peek_centers',
        centerIndices: pairs[Math.floor(rng() * pairs.length)],
      };
    }
    case 'robber': {
      if (others.length > 0) {
        const pick = others[Math.floor(rng() * others.length)];
        return { type: 'robber_swap', targetPlayerId: pick.playerId };
      }
      return { type: 'robber_skip' };
    }
    case 'troublemaker': {
      if (others.length >= 2) {
        const shuffled = shuffleArray(others, rng);
        return {
          type: 'troublemaker_swap',
          targetAId: shuffled[0].playerId,
          targetBId: shuffled[1].playerId,
        };
      }
      return { type: 'troublemaker_skip' };
    }
    case 'drunk':
      return { type: 'drunk_swap_center', centerIndex: randCenter() };
    default:
      return { type: 'acknowledge' };
  }
}

export function buildBotVoteTarget(
  state: WerewolfGameState,
  botUid: string,
  rng: () => number = Math.random
): string {
  const candidates = Object.values(state.seatRoles).filter(
    (s) => s.playerId !== botUid
  );
  if (candidates.length === 0) return botUid;

  const mySeat = state.seatRoles[botUid];
  // Werewolves and Minions avoid voting for known initial werewolves
  if (
    mySeat &&
    (mySeat.initialRole === 'werewolf' || mySeat.initialRole === 'minion')
  ) {
    const nonWolves = candidates.filter((c) => c.initialRole !== 'werewolf');
    if (nonWolves.length > 0) {
      return nonWolves[Math.floor(rng() * nonWolves.length)].playerId;
    }
  }

  return candidates[Math.floor(rng() * candidates.length)].playerId;
}

/**
 * Official One Night Ultimate Werewolf vote tally and win-condition resolver.
 * Handles ties, circle votes (maxVotes === 1 -> nobody dies), Hunter chain kills,
 * Tanner solo/co-win, and no-werewolf Minion edge cases.
 */
export function resolveWerewolfVotes(
  state: WerewolfGameState
): WerewolfResolution {
  const allSeats = Object.values(state.seatRoles);
  const voteTally: Record<string, number> = {};
  for (const seat of allSeats) {
    voteTally[seat.playerId] = 0;
  }

  for (const [voterId, targetId] of Object.entries(state.votes)) {
    if (
      targetId &&
      targetId !== voterId &&
      targetId in state.seatRoles
    ) {
      voteTally[targetId] = (voteTally[targetId] ?? 0) + 1;
    }
  }

  const maxVotes = Math.max(0, ...Object.values(voteTally));
  const isCircleVote = maxVotes <= 1;
  const eliminatedSet = new Set<string>();

  if (!isCircleVote) {
    for (const [uid, count] of Object.entries(voteTally)) {
      if (count === maxVotes) {
        eliminatedSet.add(uid);
      }
    }
  }

  // Hunter special trigger: if Hunter is eliminated, their vote target is also eliminated
  let hunterChainFromId: string | null = null;
  let hunterChainTargetId: string | null = null;
  for (const elimId of Array.from(eliminatedSet)) {
    const seat = state.seatRoles[elimId];
    if (seat?.currentRole === 'hunter') {
      const targetId = state.votes[elimId];
      if (targetId && targetId in state.seatRoles && targetId !== elimId) {
        hunterChainFromId = elimId;
        hunterChainTargetId = targetId;
        eliminatedSet.add(targetId);
      }
    }
  }

  const eliminatedIds = Array.from(eliminatedSet);
  const werewolvesInPlay = allSeats.filter((s) => s.currentRole === 'werewolf');
  const minionsInPlay = allSeats.filter((s) => s.currentRole === 'minion');

  const werewolfDied = eliminatedIds.some(
    (id) => state.seatRoles[id]?.currentRole === 'werewolf'
  );
  const tannerDied = eliminatedIds.some(
    (id) => state.seatRoles[id]?.currentRole === 'tanner'
  );
  const minionDied = eliminatedIds.some(
    (id) => state.seatRoles[id]?.currentRole === 'minion'
  );
  const anyoneDied = eliminatedIds.length > 0;

  const winningTeams: WerewolfTeam[] = [];

  if (tannerDied) {
    winningTeams.push('tanner');
  }

  if (werewolvesInPlay.length > 0) {
    if (werewolfDied) {
      winningTeams.push('village');
    } else if (!tannerDied) {
      winningTeams.push('werewolf');
    }
  } else {
    // No werewolf among players (all werewolves are in the 3 center cards)
    if (!anyoneDied) {
      winningTeams.push('village');
    } else if (minionsInPlay.length > 0 && !tannerDied && !minionDied) {
      winningTeams.push('werewolf');
    }
  }

  const winnerTeamSet = new Set<WerewolfTeam>(winningTeams);
  const winnerPlayerIds = allSeats
    .filter((seat) => {
      const team = WEREWOLF_ROLE_META[seat.currentRole].team;
      return winnerTeamSet.has(team);
    })
    .map((seat) => seat.playerId);

  const elimNames = eliminatedIds
    .map((id) => state.seatRoles[id]?.playerName || id)
    .join(', ');

  let headlineTh = '';
  let summaryTh = '';

  if (winningTeams.includes('tanner') && winningTeams.includes('village')) {
    headlineTh = 'คนฟอกหนัง & ชาวบ้านชนะร่วมกัน!';
    summaryTh = `ผู้ถูกคัดออก (${elimNames}) มีทั้งคนฟอกหนังและมนุษย์หมาป่า ทำให้คนฟอกหนังและฝ่ายชาวบ้านชนะร่วมกัน`;
  } else if (winningTeams.includes('tanner')) {
    headlineTh = 'คนฟอกหนัง (Tanner) ชนะเดี่ยว!';
    summaryTh = `${elimNames} คือคนฟอกหนังที่หลอกให้ชาวบ้านโหวตตัวเองสำเร็จ ฝ่ายอื่นแพ้ทั้งหมด!`;
  } else if (winningTeams.includes('village')) {
    headlineTh = 'ฝ่ายชาวบ้านชนะ!';
    summaryTh = isCircleVote
      ? 'ทุกคนโหวตวนคนละ 1 เสียง (ไม่มีใครตาย) และไม่มีมนุษย์หมาป่าอยู่ในวง ชาวบ้านรอดพ้นค่ำคืนนี้!'
      : `จับมนุษย์หมาป่าได้สำเร็จ (${elimNames}) หมู่บ้านกลับมาสงบสุขอีกครั้ง!`;
  } else if (winningTeams.includes('werewolf')) {
    headlineTh = 'ฝ่ายมนุษย์หมาป่าชนะ!';
    summaryTh =
      werewolvesInPlay.length === 0
        ? `ไม่มีหมาป่าในวง แต่ลูกสมุนหลอกให้ชาวบ้านโหวตผิดตัว (${elimNames}) ฝ่ายหมาป่าคว้าชัย!`
        : isCircleVote
        ? 'ไม่มีใครถูกคัดออกเพราะโหวตวนเท่ากัน แต่มนุษย์หมาป่ายังซ่อนอยู่ในวง ฝ่ายหมาป่าชนะ!'
        : `ชาวบ้านโหวตผิดตัว (${elimNames}) มนุษย์หมาป่ารอดพ้นการจับกุมไปได้!`;
  } else {
    headlineTh = 'ไม่มีฝ่ายใดชนะ!';
    summaryTh = `ไม่มีมนุษย์หมาป่าในวง แต่ชาวบ้านพลาดโหวตคัด ${elimNames} ออก ทำให้ทุกคนแพ้ร่วมกัน`;
  }

  if (hunterChainFromId && hunterChainTargetId) {
    const hunterName = state.seatRoles[hunterChainFromId]?.playerName || 'นายพราน';
    const victimName = state.seatRoles[hunterChainTargetId]?.playerName || '';
    summaryTh += ` (นายพราน ${hunterName} ยิงลาก ${victimName} ตายตามไปด้วย!)`;
  }

  return {
    voteTally,
    maxVotes,
    isCircleVote,
    eliminatedIds,
    hunterChainFromId,
    hunterChainTargetId,
    winningTeams,
    winnerPlayerIds,
    headlineTh,
    summaryTh,
  };
}
