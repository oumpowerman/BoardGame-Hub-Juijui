// บุกเบิกอโยธยา (Ayutthaya: Golden Trade) — Royal Decrees, Maritime Port Trading, Player Trade & Smart AI Bot

import {
  AYUTTHAYA_BUILDING_COSTS,
  AYUTTHAYA_DECREE_META,
  AYUTTHAYA_RESOURCE_IDS,
  AYUTTHAYA_RESOURCES,
  AYUTTHAYA_TRADE_PORTS,
  AyutthayaBuildActionId,
  AyutthayaDecreeCardInstance,
  AyutthayaGameState,
  AyutthayaMerchantState,
  AyutthayaResourceId,
} from '../data/ayutthayaData';
import {
  buildAyutthayaCanal,
  buildAyutthayaVillage,
  createAyutthayaEventId,
  createEmptyResources,
  getMonsoonStealCandidates,
  getValidBuildCanalEdges,
  getValidBuildVillageVertices,
  getValidSetupCanalEdges,
  getValidSetupVillageVertices,
  getValidUpgradeCitadelVertices,
  moveMonsoonAndSteal,
  placeSetupCanal,
  placeSetupVillage,
  recomputeAwardsAndPrestige,
  rollAyutthayaDice,
  submitMonsoonDiscard,
  upgradeAyutthayaCitadel,
} from './ayutthayaEngine';

function appendTradeLog(logs: readonly string[], entry: string): string[] {
  return [...logs, entry].slice(-28);
}

export function canAffordAction(
  resources: Record<AyutthayaResourceId, number>,
  action: AyutthayaBuildActionId,
  freeCanalsRemaining: number = 0
): boolean {
  if (action === 'canal' && freeCanalsRemaining > 0) return true;
  const cost = AYUTTHAYA_BUILDING_COSTS[action].cost;
  return AYUTTHAYA_RESOURCE_IDS.every((res) => resources[res] >= cost[res]);
}

export function buyRoyalDecreeCard(
  state: AyutthayaGameState,
  playerId: string
): AyutthayaGameState {
  if (state.subPhase !== 'action_phase' || state.activePlayerId !== playerId) {
    return state;
  }
  const merchant = state.merchants[playerId];
  if (
    !merchant ||
    state.decreeDeck.length === 0 ||
    !canAffordAction(merchant.resources, 'royal_decree')
  ) {
    return state;
  }

  const [drawnType, ...remainingDeck] = state.decreeDeck;
  const newCard: AyutthayaDecreeCardInstance = {
    id: `decree_${state.turnNumber}_${remainingDeck.length}_${drawnType}`,
    type: drawnType,
    boughtTurnNumber: state.turnNumber,
    played: drawnType === 'heritage_temple',
  };

  const nextResources = {
    ...merchant.resources,
    rice: merchant.resources.rice - 1,
    silk: merchant.resources.silk - 1,
    spices: merchant.resources.spices - 1,
  };

  const isHeritage = drawnType === 'heritage_temple';
  const summary = isHeritage
    ? `${merchant.playerName} จั่วได้การ์ดสารตรา "โบราณสถาน/วัดวาอาราม" รับ +1 คะแนนบารมีทันที!`
    : `${merchant.playerName} จั่วการ์ดสารตราจากราชสำนัก 1 ใบ (คงเหลือในกอง ${remainingDeck.length} ใบ)`;

  const updated: AyutthayaGameState = {
    ...state,
    decreeDeck: remainingDeck,
    merchants: {
      ...state.merchants,
      [playerId]: {
        ...merchant,
        resources: nextResources,
        decreeHand: [...merchant.decreeHand, newCard],
      },
    },
    actionLog: appendTradeLog(state.actionLog, `📜 ${summary}`),
    lastEventId: `buy_decree_${newCard.id}`,
    lastEventSummaryTh: summary,
  };

  return recomputeAwardsAndPrestige(updated);
}

export interface PlayRoyalDecreePayload {
  resource1?: AyutthayaResourceId;
  resource2?: AyutthayaResourceId;
  monopolyResource?: AyutthayaResourceId;
}

export function playRoyalDecreeCard(
  state: AyutthayaGameState,
  playerId: string,
  cardInstanceId: string,
  payload: PlayRoyalDecreePayload = {}
): AyutthayaGameState {
  if (
    state.subPhase !== 'action_phase' ||
    state.activePlayerId !== playerId ||
    state.decreePlayedThisTurn
  ) {
    return state;
  }

  const merchant = state.merchants[playerId];
  if (!merchant) return state;

  const card = merchant.decreeHand.find((c) => c.id === cardInstanceId);
  if (
    !card ||
    card.played ||
    card.type === 'heritage_temple' ||
    card.boughtTurnNumber === state.turnNumber
  ) {
    return state;
  }

  const nextHand = merchant.decreeHand.map((c) =>
    c.id === cardInstanceId ? { ...c, played: true } : c
  );

  const meta = AYUTTHAYA_DECREE_META[card.type];

  if (card.type === 'patrol_fleet') {
    const summary = `${merchant.playerName} ประกาศใช้สารตรา "${meta.nameTh}" — เลือกช่องย้ายพายุน้ำหลากและริบทรัพยากร!`;
    const updated: AyutthayaGameState = {
      ...state,
      subPhase: 'monsoon_move',
      decreePlayedThisTurn: true,
      merchants: {
        ...state.merchants,
        [playerId]: {
          ...merchant,
          decreeHand: nextHand,
          playedPatrolCount: merchant.playedPatrolCount + 1,
        },
      },
      actionLog: appendTradeLog(state.actionLog, `⛵ ${summary}`),
      lastEventId: `play_patrol_${cardInstanceId}`,
      lastEventSummaryTh: summary,
    };
    return recomputeAwardsAndPrestige(updated);
  }

  if (card.type === 'shortcut_canal') {
    const hasValidEdges = getValidBuildCanalEdges(state, playerId).length > 0;
    if (!hasValidEdges) {
      return state;
    }
    const summary = `${merchant.playerName} ประกาศใช้สารตรา "${meta.nameTh}" — ได้รับสิทธิ์วางคลองฟรีทันที 2 เส้น!`;
    return {
      ...state,
      decreePlayedThisTurn: true,
      freeCanalsRemaining: state.freeCanalsRemaining + 2,
      merchants: {
        ...state.merchants,
        [playerId]: { ...merchant, decreeHand: nextHand },
      },
      actionLog: appendTradeLog(state.actionLog, `⛏️ ${summary}`),
      lastEventId: `play_shortcut_${cardInstanceId}`,
      lastEventSummaryTh: summary,
    };
  }

  if (card.type === 'krom_tha_minister') {
    const res1 = payload.resource1 ?? 'rice';
    const res2 = payload.resource2 ?? 'spices';
    const nextResources = { ...merchant.resources };
    nextResources[res1] += 1;
    nextResources[res2] += 1;
    const summary = `${merchant.playerName} ประกาศใช้สารตรา "${meta.nameTh}" เบิก ${AYUTTHAYA_RESOURCES[res1].nameTh} และ ${AYUTTHAYA_RESOURCES[res2].nameTh} จากพระคลังสินค้า!`;
    return {
      ...state,
      decreePlayedThisTurn: true,
      merchants: {
        ...state.merchants,
        [playerId]: {
          ...merchant,
          resources: nextResources,
          decreeHand: nextHand,
        },
      },
      actionLog: appendTradeLog(state.actionLog, `💰 ${summary}`),
      lastEventId: `play_kromtha_${cardInstanceId}`,
      lastEventSummaryTh: summary,
    };
  }

  if (card.type === 'royal_monopoly') {
    const targetRes = payload.monopolyResource ?? 'spices';
    const nextMerchants: Record<string, AyutthayaMerchantState> = {};
    let totalCollected = 0;

    for (const pid of state.turnOrderIds) {
      const m = state.merchants[pid];
      if (!m || pid === playerId) continue;
      const taken = m.resources[targetRes];
      totalCollected += taken;
      nextMerchants[pid] = {
        ...m,
        resources: { ...m.resources, [targetRes]: 0 },
      };
    }

    nextMerchants[playerId] = {
      ...merchant,
      decreeHand: nextHand,
      resources: {
        ...merchant.resources,
        [targetRes]: merchant.resources[targetRes] + totalCollected,
      },
    };

    const summary = `${merchant.playerName} ประกาศใช้สารตรา "ผูกขาดพระคลังสินค้า" ยึด ${AYUTTHAYA_RESOURCES[targetRes].nameTh} จากเจ้าสัวทุกคนรวม ${totalCollected} ใบ!`;
    return {
      ...state,
      decreePlayedThisTurn: true,
      merchants: nextMerchants,
      actionLog: appendTradeLog(state.actionLog, `👑 ${summary}`),
      lastEventId: `play_monopoly_${cardInstanceId}`,
      lastEventSummaryTh: summary,
    };
  }

  return state;
}

export function getPlayerTradeRates(
  state: AyutthayaGameState,
  playerId: string
): Record<AyutthayaResourceId, 2 | 3 | 4> {
  const rates: Record<AyutthayaResourceId, 2 | 3 | 4> = {
    rice: 4,
    teak: 4,
    silk: 4,
    brick: 4,
    spices: 4,
  };

  for (const v of state.vertices) {
    if (v.ownerId !== playerId || !v.portId) continue;
    const port = AYUTTHAYA_TRADE_PORTS.find((p) => p.id === v.portId);
    if (!port) continue;
    if (port.resource === 'any') {
      AYUTTHAYA_RESOURCE_IDS.forEach((res) => {
        if (rates[res] > 3) rates[res] = 3;
      });
    } else {
      rates[port.resource] = 2;
    }
  }

  return rates;
}

export function executeBankOrPortTrade(
  state: AyutthayaGameState,
  playerId: string,
  giveResource: AyutthayaResourceId,
  wantResource: AyutthayaResourceId
): AyutthayaGameState {
  if (
    state.subPhase !== 'action_phase' ||
    state.activePlayerId !== playerId ||
    giveResource === wantResource
  ) {
    return state;
  }

  const merchant = state.merchants[playerId];
  if (!merchant) return state;

  const rates = getPlayerTradeRates(state, playerId);
  const ratio = rates[giveResource];
  if (merchant.resources[giveResource] < ratio) return state;

  const nextResources = {
    ...merchant.resources,
    [giveResource]: merchant.resources[giveResource] - ratio,
    [wantResource]: merchant.resources[wantResource] + 1,
  };

  const summary = `${merchant.playerName} ค้าขายผ่านท่าเรือสำเภา (${ratio}:1) ส่งออก ${AYUTTHAYA_RESOURCES[giveResource].nameTh} ${ratio} ใบ แลกรับ ${AYUTTHAYA_RESOURCES[wantResource].nameTh} 1 ใบ`;

  return {
    ...state,
    merchants: {
      ...state.merchants,
      [playerId]: { ...merchant, resources: nextResources },
    },
    actionLog: appendTradeLog(state.actionLog, `⚓ ${summary}`),
    lastEventId: createAyutthayaEventId(`trade_port_${playerId}_t${state.turnNumber}`),
    lastEventSummaryTh: summary,
  };
}

export function proposePlayerTrade(
  state: AyutthayaGameState,
  playerId: string,
  giveResource: AyutthayaResourceId,
  giveAmount: number,
  wantResource: AyutthayaResourceId,
  wantAmount: number
): AyutthayaGameState {
  if (
    state.subPhase !== 'action_phase' ||
    state.activePlayerId !== playerId ||
    giveResource === wantResource ||
    giveAmount <= 0 ||
    wantAmount <= 0
  ) {
    return state;
  }
  const merchant = state.merchants[playerId];
  if (!merchant || merchant.resources[giveResource] < giveAmount) {
    return state;
  }

  const summary = `${merchant.playerName} ยื่นข้อเสนอการค้า: มอบ ${AYUTTHAYA_RESOURCES[giveResource].nameTh} ${giveAmount} ใบ แลกกับ ${AYUTTHAYA_RESOURCES[wantResource].nameTh} ${wantAmount} ใบ`;

  return {
    ...state,
    pendingTradeOffer: {
      id: createAyutthayaEventId(`offer_${state.turnNumber}`),
      fromPlayerId: playerId,
      fromPlayerName: merchant.playerName,
      giveResource,
      giveAmount,
      wantResource,
      wantAmount,
      declinedByIds: [],
    },
    actionLog: appendTradeLog(state.actionLog, `🤝 ${summary}`),
    lastEventId: createAyutthayaEventId(`offer_${playerId}_t${state.turnNumber}`),
    lastEventSummaryTh: summary,
  };
}

export function respondToPlayerTrade(
  state: AyutthayaGameState,
  responderId: string,
  decision: 'accept' | 'decline' | 'cancel'
): AyutthayaGameState {
  const offer = state.pendingTradeOffer;
  if (!offer) return state;

  if (decision === 'cancel' && responderId === offer.fromPlayerId) {
    return {
      ...state,
      pendingTradeOffer: null,
      lastEventId: createAyutthayaEventId(`trade_cancel_${offer.id}`),
      lastEventSummaryTh: `${offer.fromPlayerName} ยกเลิกข้อเสนอการค้า`,
    };
  }

  if (responderId === offer.fromPlayerId) return state;
  const responder = state.merchants[responderId];
  const proposer = state.merchants[offer.fromPlayerId];
  if (!responder || !proposer) {
    return {
      ...state,
      pendingTradeOffer: null,
      lastEventId: createAyutthayaEventId(`trade_expired_${offer.id}`),
      lastEventSummaryTh: 'ข้อเสนอการค้าสิ้นสุดลงแล้ว',
    };
  }

  if (decision === 'decline') {
    const declinedByIds = offer.declinedByIds.includes(responderId)
      ? offer.declinedByIds
      : [...offer.declinedByIds, responderId];
    const allOpponentsDeclined = state.turnOrderIds
      .filter((id) => id !== offer.fromPlayerId)
      .every((id) => declinedByIds.includes(id));

    return {
      ...state,
      pendingTradeOffer: allOpponentsDeclined
        ? null
        : { ...offer, declinedByIds },
      lastEventId: createAyutthayaEventId(`trade_decline_${responderId}`),
      lastEventSummaryTh: allOpponentsDeclined
        ? `ไม่มีเจ้าสัวตอบรับข้อเสนอการค้าของ ${offer.fromPlayerName}`
        : `${responder.playerName} ปฏิเสธข้อเสนอการค้า`,
    };
  }

  if (proposer.resources[offer.giveResource] < offer.giveAmount) {
    const cancelSummary = `ข้อเสนอการค้าของ ${proposer.playerName} ถูกยกเลิกอัตโนมัติเนื่องจากทรัพยากรไม่เพียงพอแล้ว`;
    return {
      ...state,
      pendingTradeOffer: null,
      actionLog: appendTradeLog(state.actionLog, `⚠️ ${cancelSummary}`),
      lastEventId: createAyutthayaEventId(`trade_stale_${offer.id}`),
      lastEventSummaryTh: cancelSummary,
    };
  }

  if (responder.resources[offer.wantResource] < offer.wantAmount) {
    return state;
  }

  const nextProposerRes = {
    ...proposer.resources,
    [offer.giveResource]:
      proposer.resources[offer.giveResource] - offer.giveAmount,
    [offer.wantResource]:
      proposer.resources[offer.wantResource] + offer.wantAmount,
  };

  const nextResponderRes = {
    ...responder.resources,
    [offer.wantResource]:
      responder.resources[offer.wantResource] - offer.wantAmount,
    [offer.giveResource]:
      responder.resources[offer.giveResource] + offer.giveAmount,
  };

  const summary = `${responder.playerName} ตอบรับการค้ากับ ${proposer.playerName} (${AYUTTHAYA_RESOURCES[offer.giveResource].nameTh} ${offer.giveAmount} ⇄ ${AYUTTHAYA_RESOURCES[offer.wantResource].nameTh} ${offer.wantAmount})`;

  return {
    ...state,
    pendingTradeOffer: null,
    merchants: {
      ...state.merchants,
      [proposer.playerId]: { ...proposer, resources: nextProposerRes },
      [responder.playerId]: { ...responder, resources: nextResponderRes },
    },
    actionLog: appendTradeLog(state.actionLog, `🤝 ${summary}`),
    lastEventId: `trade_done_${offer.id}`,
    lastEventSummaryTh: summary,
  };
}

export function endAyutthayaTurn(
  state: AyutthayaGameState,
  playerId: string
): AyutthayaGameState {
  if (state.subPhase !== 'action_phase' || state.activePlayerId !== playerId) {
    return state;
  }
  const currentIdx = state.turnOrderIds.indexOf(playerId);
  const nextIdx =
    currentIdx >= 0 ? (currentIdx + 1) % state.turnOrderIds.length : 0;
  const nextPlayerId = state.turnOrderIds[nextIdx] ?? playerId;
  const currentName = state.merchants[playerId]?.playerName ?? 'เจ้าสัว';
  const nextName = state.merchants[nextPlayerId]?.playerName ?? 'เจ้าสัว';

  const summary = `${currentName} จบเทิร์น — เข้าสู่เทิร์นของ ${nextName} (รอทอยลูกเต๋า)`;

  return {
    ...state,
    subPhase: 'roll_phase',
    turnNumber: state.turnNumber + 1,
    activePlayerId: nextPlayerId,
    lastDice: null,
    decreePlayedThisTurn: false,
    freeCanalsRemaining: 0,
    pendingTradeOffer: null,
    actionLog: appendTradeLog(state.actionLog, `⏳ ${summary}`),
    lastEventId: `turn_${state.turnNumber + 1}_${nextPlayerId}`,
    lastEventSummaryTh: summary,
  };
}

export function executeNextAyutthayaBotStep(
  state: AyutthayaGameState,
  botPlayerId: string,
  rng: () => number = Math.random
): AyutthayaGameState {
  if (state.subPhase === 'finished') return state;
  const bot = state.merchants[botPlayerId];
  if (!bot) return state;

  if (state.subPhase === 'monsoon_discard' && bot.pendingDiscardCount > 0) {
    const discardSelection = createEmptyResources();
    const tempRes = { ...bot.resources };
    let remaining = bot.pendingDiscardCount;
    while (remaining > 0) {
      const richest = [...AYUTTHAYA_RESOURCE_IDS].sort(
        (a, b) => tempRes[b] - tempRes[a]
      )[0];
      if (!richest || tempRes[richest] <= 0) break;
      discardSelection[richest] += 1;
      tempRes[richest] -= 1;
      remaining -= 1;
    }
    return submitMonsoonDiscard(state, botPlayerId, discardSelection);
  }

  if (
    state.pendingTradeOffer &&
    state.pendingTradeOffer.fromPlayerId !== botPlayerId &&
    !state.pendingTradeOffer.declinedByIds.includes(botPlayerId)
  ) {
    const offer = state.pendingTradeOffer;
    const canAccept =
      bot.resources[offer.wantResource] >= offer.wantAmount + 1 &&
      bot.resources[offer.giveResource] === 0 &&
      offer.giveAmount >= offer.wantAmount;
    return respondToPlayerTrade(
      state,
      botPlayerId,
      canAccept ? 'accept' : 'decline'
    );
  }

  if (state.activePlayerId !== botPlayerId) return state;

  if (state.subPhase === 'setup_village') {
    const validVertices = getValidSetupVillageVertices(state);
    if (validVertices.length === 0) return state;
    const scored = validVertices
      .map((vId) => {
        const v = state.vertices[vId];
        let score = v.portId ? 2 : 0;
        const terrains = new Set<string>();
        for (const hId of v.adjacentHexIds) {
          const hex = state.hexes[hId];
          if (!hex || !hex.numberToken) continue;
          const pips = 6 - Math.abs(7 - hex.numberToken);
          score += pips * 2;
          terrains.add(hex.terrain);
        }
        score += terrains.size * 2;
        return { vId, score };
      })
      .sort((a, b) => b.score - a.score);
    return placeSetupVillage(state, botPlayerId, scored[0].vId);
  }

  if (state.subPhase === 'setup_canal') {
    const validEdges = getValidSetupCanalEdges(state);
    if (validEdges.length === 0) return state;
    const chosenEdge =
      validEdges[Math.floor(rng() * validEdges.length)] ?? validEdges[0];
    return placeSetupCanal(state, botPlayerId, chosenEdge);
  }

  if (state.subPhase === 'roll_phase') {
    return rollAyutthayaDice(state, botPlayerId, rng);
  }

  if (state.subPhase === 'monsoon_move') {
    const candidateHexes = state.hexes.filter((h) => !h.hasMonsoon);
    const scoredHexes = candidateHexes
      .map((h) => {
        let score = h.numberToken ? 6 - Math.abs(7 - h.numberToken) : 0;
        for (const vId of h.vertexIds) {
          const v = state.vertices[vId];
          if (!v || !v.ownerId) continue;
          if (v.ownerId === botPlayerId) score -= 12;
          else score += 6;
        }
        return { hexId: h.id, score };
      })
      .sort((a, b) => b.score - a.score);
    const targetHexId = scoredHexes[0]?.hexId ?? 0;
    const victims = getMonsoonStealCandidates(state, botPlayerId, targetHexId);
    return moveMonsoonAndSteal(
      state,
      botPlayerId,
      targetHexId,
      victims[0],
      rng
    );
  }

  if (state.subPhase === 'action_phase') {
    if (state.freeCanalsRemaining > 0) {
      const validEdges = getValidBuildCanalEdges(state, botPlayerId);
      if (validEdges.length > 0) {
        return buildAyutthayaCanal(state, botPlayerId, validEdges[0]);
      }
    }

    const citadelVertices = getValidUpgradeCitadelVertices(state, botPlayerId);
    if (
      citadelVertices.length > 0 &&
      canAffordAction(bot.resources, 'citadel')
    ) {
      return upgradeAyutthayaCitadel(state, botPlayerId, citadelVertices[0]);
    }

    const villageVertices = getValidBuildVillageVertices(state, botPlayerId);
    if (
      villageVertices.length > 0 &&
      canAffordAction(bot.resources, 'village')
    ) {
      return buildAyutthayaVillage(state, botPlayerId, villageVertices[0]);
    }

    if (!state.decreePlayedThisTurn) {
      const playableCard = bot.decreeHand.find(
        (c) =>
          !c.played &&
          c.type !== 'heritage_temple' &&
          c.boughtTurnNumber < state.turnNumber
      );
      if (playableCard) {
        const scarce = [...AYUTTHAYA_RESOURCE_IDS].sort(
          (a, b) => bot.resources[a] - bot.resources[b]
        );
        return playRoyalDecreeCard(state, botPlayerId, playableCard.id, {
          resource1: scarce[0] ?? 'rice',
          resource2: scarce[1] ?? 'spices',
          monopolyResource: scarce[0] ?? 'spices',
        });
      }
    }

    const rates = getPlayerTradeRates(state, botPlayerId);
    const scarceRes = AYUTTHAYA_RESOURCE_IDS.find(
      (r) => bot.resources[r] === 0
    );
    const surplusRes = AYUTTHAYA_RESOURCE_IDS.find(
      (r) => bot.resources[r] >= rates[r] + 1
    );
    if (scarceRes && surplusRes && scarceRes !== surplusRes) {
      return executeBankOrPortTrade(state, botPlayerId, surplusRes, scarceRes);
    }

    if (
      state.decreeDeck.length > 0 &&
      canAffordAction(bot.resources, 'royal_decree')
    ) {
      return buyRoyalDecreeCard(state, botPlayerId);
    }

    const canalEdges = getValidBuildCanalEdges(state, botPlayerId);
    if (
      canalEdges.length > 0 &&
      canAffordAction(bot.resources, 'canal') &&
      (villageVertices.length === 0 || bot.longestCanalLength >= 3)
    ) {
      return buildAyutthayaCanal(state, botPlayerId, canalEdges[0]);
    }

    return endAyutthayaTurn(state, botPlayerId);
  }

  return state;
}
