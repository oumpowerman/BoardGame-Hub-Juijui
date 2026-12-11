import { FirestorePlayer, FirestoreRoom } from '../../../../firebase/tableService';
import {
  create3DGoldBullionBar,
  create3DShowdownClashCard,
} from '../deadLast3DModels';
import { DeadLastArenaSceneContext } from './arenaFrameAnimator';

export interface VaultPlaqueCopy {
  headline: string;
  subline: string;
  accentHex: string;
}

export function formatTimer(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function resolveVaultPlaqueCopy({
  room,
  players,
  remainingSeconds,
}: {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  remainingSeconds: number | null;
}): VaultPlaqueCopy {
  const potCount = room.dlCenterPot?.length ?? 0;
  const aliveCount = (room.dlAliveIds || []).length;
  const lockedCount = players.filter(
    (p) => (room.dlAliveIds || []).includes(p.id) && Boolean(p.dlVoteTargetId)
  ).length;

  let headline = `💰 ทองกองกลาง ${potCount} แท่ง`;
  let subline = `ล็อกไพ่แล้ว ${lockedCount}/${aliveCount} คน`;
  let accentHex = '#f59e0b';

  if (room.status === 'dl_collusion') {
    if (remainingSeconds !== null) {
      headline = `⏱️ ${formatTimer(remainingSeconds)} · ${potCount} แท่ง`;
      accentHex = remainingSeconds <= 15 ? '#f43f5e' : '#f59e0b';
    }
  } else if (room.status === 'dl_vote_reveal') {
    headline = `🎯 เปิดไพ่เล็งเป้า!`;
    subline =
      room.dlLastVoteResult?.topVoteCount &&
      room.dlLastVoteResult.topVoteCount > 0
        ? `เป้าหมายสูงสุด ${room.dlLastVoteResult.topVoteCount} โหวต`
        : 'ตรวจสอบผลการโหวต';
    accentHex = '#f43f5e';
  } else if (room.status === 'dl_ambush_revenge') {
    headline = '⚡ AMBUSH COUNTER!';
    subline = 'ผู้ซุ่มโจมตีกำลังเลือกเป้าเชือด';
    accentHex = '#c084fc';
  } else if (room.status === 'dl_showdown') {
    const showdownLockedCount = players.filter(
      (p) =>
        (room.dlAliveIds || []).includes(p.id) && Boolean(p.dlShowdownChoice)
    ).length;
    headline = '⚔️ FINAL SHOWDOWN';
    subline = `ชิงทอง ${potCount} แท่ง · ล็อกไพ่ ${showdownLockedCount}/2`;
    accentHex = '#fde047';
  } else if (room.status === 'dl_round_end') {
    headline = `🏆 สรุปรอบที่ ${room.dlRoundNumber || 1}`;
    subline =
      room.dlRoundSummary?.outcomeType === 'no_survivors'
        ? 'ไม่มีผู้รอดชีวิต · ทองทบรอบหน้า'
        : 'แจกจ่ายทองคำเรียบร้อย';
    accentHex = '#34d399';
  } else if (room.status === 'dl_game_over') {
    headline = '👑 GRAND CHAMPION';
    subline = room.dlWinnerName || 'จบเกมปล้นทองคำ';
    accentHex = '#fde047';
  }

  return { headline, subline, accentHex };
}

export function syncVaultPlaque(
  ctx: DeadLastArenaSceneContext,
  params: {
    room: FirestoreRoom;
    players: FirestorePlayer[];
    remainingSeconds: number | null;
  }
): void {
  const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
  const { headline, subline, accentHex } = resolveVaultPlaqueCopy(params);
  ctx.tableStage.updateVaultPlaque(headline, subline, accentHex, maxAnisotropy);
}

export function buildCenterVaultRenderKey({
  room,
  players,
}: {
  room: FirestoreRoom;
  players: FirestorePlayer[];
}): string {
  const potStr = (room.dlCenterPot || []).join(',');
  const showdownPayouts = room.dlShowdownResult
    ? Object.values(room.dlShowdownResult.payouts).flat().join(',')
    : '';
  const roundPayouts = room.dlRoundSummary
    ? Object.values(room.dlRoundSummary.payouts).flat().join(',')
    : '';
  const showdownStatus = players
    .map((p) => `${p.id}:${p.dlShowdownChoice || ''}`)
    .join('|');
  return `${room.status}__${room.dlRoundNumber || 1}__${potStr}__${showdownPayouts}__${roundPayouts}__${showdownStatus}`;
}

export function syncCenterVaultObjects(
  ctx: DeadLastArenaSceneContext,
  {
    room,
    players,
  }: {
    room: FirestoreRoom;
    players: FirestorePlayer[];
  }
): void {
  ctx.activeGoldBars.forEach((b) => {
    ctx.goldBarsGroup.remove(b.root);
    b.disposeBar();
  });
  ctx.activeGoldBars = [];

  ctx.activeShowdownCards.forEach((c) => {
    ctx.showdownCardsGroup.remove(c.root);
    c.disposeCard();
  });
  ctx.activeShowdownCards = [];

  const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
  const isRoundEndOrOver =
    room.status === 'dl_round_end' || room.status === 'dl_game_over';

  // Determine gold bars to display in the central vault tray
  let displayBars: number[] = room.dlCenterPot || [];
  if (isRoundEndOrOver && displayBars.length === 0) {
    const fromShowdown = room.dlShowdownResult
      ? Object.values(room.dlShowdownResult.payouts).flat()
      : [];
    const fromSummary = room.dlRoundSummary
      ? Object.values(room.dlRoundSummary.payouts).flat()
      : [];
    displayBars =
      fromShowdown.length > 0
        ? fromShowdown
        : fromSummary.length > 0
        ? fromSummary
        : [2, 2, 2];
  }

  const cappedBars = displayBars.slice(0, 8);
  cappedBars.forEach((val, idx) => {
    const barHandle = create3DGoldBullionBar({
      value: val,
      index: idx,
      totalBars: cappedBars.length,
      isRevealed: isRoundEndOrOver,
      maxAnisotropy,
    });
    ctx.goldBarsGroup.add(barHandle.root);
    ctx.activeGoldBars.push(barHandle);
  });

  // Build Final 2 Showdown 3D Clash Cards during dl_showdown or dl_round_end (when showdown occurred)
  if (room.status === 'dl_showdown') {
    const aliveIds = room.dlAliveIds || [];
    const finalists = players.filter((p) => aliveIds.includes(p.id)).slice(0, 2);
    finalists.forEach((p, idx) => {
      const cardHandle = create3DShowdownClashCard({
        player: p,
        choice: p.dlShowdownChoice || null,
        isRevealed: false,
        isSubmitted: Boolean(p.dlShowdownChoice),
        side: idx === 0 ? 'left' : 'right',
        payoutPts: 0,
        maxAnisotropy,
      });
      ctx.showdownCardsGroup.add(cardHandle.root);
      ctx.activeShowdownCards.push(cardHandle);
    });
  } else if (room.status === 'dl_round_end' && room.dlShowdownResult) {
    const sd = room.dlShowdownResult;
    const pA = players.find((p) => p.id === sd.finalistAId);
    const pB = players.find((p) => p.id === sd.finalistBId);
    if (pA && pB) {
      const gainA = (sd.payouts[pA.id] || []).reduce((s, v) => s + v, 0);
      const gainB = (sd.payouts[pB.id] || []).reduce((s, v) => s + v, 0);
      const cardA = create3DShowdownClashCard({
        player: pA,
        choice: sd.choiceA,
        isRevealed: true,
        isSubmitted: true,
        side: 'left',
        payoutPts: gainA,
        maxAnisotropy,
      });
      const cardB = create3DShowdownClashCard({
        player: pB,
        choice: sd.choiceB,
        isRevealed: true,
        isSubmitted: true,
        side: 'right',
        payoutPts: gainB,
        maxAnisotropy,
      });
      ctx.showdownCardsGroup.add(cardA.root, cardB.root);
      ctx.activeShowdownCards.push(cardA, cardB);
    }
  }
}
