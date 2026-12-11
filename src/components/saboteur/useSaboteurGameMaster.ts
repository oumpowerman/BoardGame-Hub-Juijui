import { useEffect, useRef } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  discardSaboteurCards,
  executeSaboteurTheft,
  isAutoControlledSeat,
  playSaboteurActionCard,
  playSaboteurPathTile,
  resolveUnifiedSpeakerState,
  updateSaboteurSpeakerMode,
} from '../../firebase/tableService';
import { tableAudio } from '../../utils/tableAudio';
import { getSabCardDef } from '../../data/saboteurCards';
import {
  SabBoardMap,
  getValidPlacementsForCard,
} from '../../utils/saboteurEngine';
import {
  EventAudioInstruction,
  PhaseAudioInstruction,
  TabletopGameAudioPack,
  useTabletopAudioOrchestrator,
} from '../../hooks/useTabletopAudioOrchestrator';

interface UseSaboteurGameMasterProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
}

function playEventSfx(
  eventType: NonNullable<FirestoreRoom['sabLastEvent']>['type'] | undefined
) {
  switch (eventType) {
    case 'place_path':
      tableAudio.playMineDig();
      break;
    case 'goal_stone':
      tableAudio.playCardFlip();
      break;
    case 'goal_gold':
      tableAudio.playGoldFoundFanfare();
      break;
    case 'rockfall':
      tableAudio.playRockfall();
      break;
    case 'break_tool':
      tableAudio.playToolBreak();
      break;
    case 'fix_tool':
    case 'discard_repair':
    case 'free_jail':
      tableAudio.playToolRepair();
      break;
    case 'jail':
      tableAudio.playJailLock();
      break;
    case 'map':
    case 'inspect':
    case 'swap_hats':
    case 'swap_hands':
    case 'theft':
    case 'hands_off':
    case 'theft_steal':
      tableAudio.playCardFlip();
      break;
    case 'round_end':
      tableAudio.playDramaticReveal(false);
      break;
    default:
      break;
  }
}

export const SABOTEUR_AUDIO_PACK: TabletopGameAudioPack = {
  resolveSpeakerState: (room) =>
    resolveUnifiedSpeakerState(room, {
      ipadConnectedKey: 'sabIpadConnected',
      speakerModeKey: 'sabSpeakerMode',
    }),

  persistSpeakerMode: async (roomId, nextMode) => {
    await updateSaboteurSpeakerMode(roomId, nextMode);
  },

  resolvePhaseAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ): PhaseAudioInstruction | null => {
    if (room.status === 'lobby') return null;

    const round = room.sabRoundNumber || 1;
    const phaseKey = `${room.id}_${room.status}_r${round}`;

    if (room.status === 'saboteur_role_deal') {
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playDiceRoll(),
        narration: {
          kind: 'clip',
          clipId: 'sab_role_deal',
          dynamicText: `รอบที่ ${round}`,
          dynamicPosition: 'before',
        },
      };
    }

    if (room.status === 'saboteur_playing') {
      const firstPlayer = players.find(
        (p) => p.id === room.sabCurrentPlayerId
      );
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playMorningGong(),
        narration: {
          kind: 'clip',
          clipId: 'sab_playing_start',
          dynamicText: firstPlayer
            ? `เริ่มเทิร์นแรกที่คุณ ${firstPlayer.name}`
            : undefined,
          dynamicPosition: 'after',
        },
      };
    }

    if (room.status === 'saboteur_round_end') {
      const faction = room.sabRoundSummary?.winnerFaction;
      if (faction === 'saboteur') {
        return {
          phaseKey,
          priority: 'CRITICAL_PHASE',
          playSfx: () => tableAudio.playDramaticReveal(false),
          narration: {
            kind: 'clip',
            clipId: 'sab_round_saboteurs_win',
          },
        };
      }
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playGoldFoundFanfare(),
        narration: {
          kind: 'clip',
          clipId: 'sab_goal_gold',
          dynamicText: room.sabRoundSummary?.winnerSummaryTh,
          dynamicPosition: 'after',
        },
      };
    }

    if (room.status === 'saboteur_game_over') {
      const scores = room.sabGoldScores || {};
      const sorted = [...players].sort(
        (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
      );
      const champ = sorted[0];
      return {
        phaseKey,
        priority: 'CRITICAL_PHASE',
        playSfx: () => tableAudio.playGoldFoundFanfare(),
        narration: {
          kind: 'clip',
          clipId: 'sab_game_over',
          dynamicText: champ
            ? `ผู้ชนะคือคุณ ${champ.name} ด้วยทองคำ ${scores[champ.id] ?? 0} ก้อน!`
            : undefined,
          dynamicPosition: 'after',
        },
      };
    }

    return null;
  },

  resolveEventAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ): EventAudioInstruction | null => {
    const evt = room.sabLastEvent;
    if (!evt) return null;

    const nextPlayer = players.find((p) => p.id === room.sabCurrentPlayerId);
    const shouldAnnounceNextTurn =
      room.status === 'saboteur_playing' &&
      Boolean(nextPlayer) &&
      evt.type !== 'round_start' &&
      evt.type !== 'round_end' &&
      evt.type !== 'goal_gold' &&
      evt.type !== 'theft_steal';
    const nextTurnPhrase =
      shouldAnnounceNextTurn && nextPlayer
        ? `ต่อไปถึงเทิร์นของคุณ ${nextPlayer.name}`
        : undefined;

    let narration: EventAudioInstruction['narration'];
    if (room.status === 'saboteur_playing') {
      if (evt.type === 'goal_stone') {
        narration = {
          kind: 'clip',
          clipId: 'sab_goal_stone',
          dynamicText: nextTurnPhrase,
          dynamicPosition: 'after',
        };
      } else if (evt.type === 'rockfall') {
        narration = {
          kind: 'clip',
          clipId: 'sab_rockfall',
          dynamicText: nextTurnPhrase,
          dynamicPosition: 'after',
        };
      } else if (evt.type === 'break_tool') {
        narration = {
          kind: 'clip',
          clipId: 'sab_sabotage',
          dynamicText: nextTurnPhrase,
          dynamicPosition: 'after',
        };
      } else if (evt.type === 'jail') {
        narration = {
          kind: 'clip',
          clipId: 'sab_jail',
          dynamicText: nextTurnPhrase,
          dynamicPosition: 'after',
        };
      } else if (nextTurnPhrase) {
        narration = {
          kind: 'text',
          text: nextTurnPhrase,
        };
      }
    }

    return {
      eventId: evt.id,
      actorId: evt.actorId,
      playSfxOnActorDevice: true,
      priority: 'GAME_EVENT',
      playSfx: () => playEventSfx(evt.type),
      narration,
    };
  },

  resolveReplayText: (room: FirestoreRoom, players: FirestorePlayer[]) => {
    const evtSummary = room.sabLastEvent?.summaryTh;
    const currentTurnPlayer = players.find(
      (p) => p.id === room.sabCurrentPlayerId
    );
    return room.status === 'saboteur_playing' && currentTurnPlayer
      ? `${evtSummary ? `${evtSummary} — ` : ''}ขณะนี้ถึงเทิร์นของคุณ ${currentTurnPlayer.name}`
      : evtSummary || 'เกมซาโบทัวสองกำลังดำเนินอยู่';
  },

  testVoice: {
    clipId: 'sab_test',
    playSfx: () => tableAudio.playMineDig(),
  },
};

export function useSaboteurGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseSaboteurGameMasterProps) {
  const audio = useTabletopAudioOrchestrator({
    activeRoom,
    players,
    currentUid,
    isIpadBoardView,
    audioPack: SABOTEUR_AUDIO_PACK,
  });

  const isHost = activeRoom?.hostId === currentUid;
  const lastTurnChimeKeyRef = useRef<string>('');

  // Play gentle personal turn chime + subtle haptic on the active player's mobile device
  useEffect(() => {
    if (
      !activeRoom ||
      isIpadBoardView ||
      activeRoom.status !== 'saboteur_playing'
    ) {
      lastTurnChimeKeyRef.current = '';
      return;
    }

    const isMyTurnNow = activeRoom.sabCurrentPlayerId === currentUid;
    if (!isMyTurnNow) return;

    const turnKey = `${activeRoom.id}_r${activeRoom.sabRoundNumber || 1}_t${
      activeRoom.sabTurnIndex ?? 0
    }_${activeRoom.sabLastEvent?.id || 'start'}`;
    if (lastTurnChimeKeyRef.current === turnKey) return;
    lastTurnChimeKeyRef.current = turnKey;

    if (audio.isSfxEnabled) {
      tableAudio.playSaboteurTurnChime();
    }
    tableAudio.vibrate([45, 35, 45]);
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.sabRoundNumber,
    activeRoom?.sabTurnIndex,
    activeRoom?.sabCurrentPlayerId,
    activeRoom?.sabLastEvent?.id,
    currentUid,
    isIpadBoardView,
    audio.isSfxEnabled,
  ]);

  // Automated Practice Bot AI Controller (Runs on Host / iPad with smooth 850ms thinking delay)
  useEffect(() => {
    if (!activeRoom) return;
    const isPrimaryController =
      (isHost || isIpadBoardView) &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible';
    const failoverOffsetMs = isPrimaryController ? 0 : 2200;

    // Bot Turn during saboteur_playing
    if (activeRoom.status === 'saboteur_playing') {
      const currentBot = players.find(
        (p) => p.id === activeRoom.sabCurrentPlayerId
      );
      if (!currentBot || !isAutoControlledSeat(currentBot, currentUid)) {
        return;
      }

      const timer = window.setTimeout(async () => {
        try {
          const hand = currentBot.sabHand || [];
          if (hand.length === 0) return;

          const board: SabBoardMap = activeRoom.sabBoard || {};
          const isSaboteur = currentBot.role === 'sab_saboteur';
          const isBlocked =
            Boolean(currentBot.sabJailed) ||
            (currentBot.sabBrokenTools?.length || 0) > 0;

          // 1. If jailed and has free_jail card -> free self!
          if (currentBot.sabJailed) {
            const freeCard = hand.find(
              (cid) =>
                getSabCardDef(cid)?.kind === 'action' &&
                (getSabCardDef(cid) as { actionType?: string })?.actionType ===
                  'free_jail'
            );
            if (freeCard) {
              await playSaboteurActionCard(
                activeRoom.id,
                currentBot.id,
                freeCard,
                {
                  targetPlayerId: currentBot.id,
                }
              );
              return;
            }
          }

          // 2. If broken tool and has matching fix card -> fix self!
          if ((currentBot.sabBrokenTools?.length || 0) > 0) {
            const broken = currentBot.sabBrokenTools || [];
            const fixCard = hand.find((cid) => {
              const d = getSabCardDef(cid);
              return (
                d?.kind === 'action' &&
                d.actionType === 'fix_tool' &&
                d.tools?.some((t) => broken.includes(t))
              );
            });
            if (fixCard) {
              const def = getSabCardDef(fixCard);
              const tool =
                def?.kind === 'action'
                  ? def.tools?.find((t) => broken.includes(t))
                  : undefined;
              await playSaboteurActionCard(
                activeRoom.id,
                currentBot.id,
                fixCard,
                {
                  targetPlayerId: currentBot.id,
                  toolToFix: tool,
                }
              );
              return;
            }
            if (hand.length >= 2) {
              await discardSaboteurCards(
                activeRoom.id,
                currentBot.id,
                hand.slice(0, 2),
                broken[0]
              );
              return;
            }
          }

          // 3. If able to place path tiles, look for the smartest placement
          if (!isBlocked) {
            const pathCards = hand.filter(
              (cid) => getSabCardDef(cid)?.kind === 'path'
            );
            let bestMove: {
              cardId: string;
              x: number;
              y: number;
              rotated: boolean;
              score: number;
            } | null = null;

            for (const cid of pathCards) {
              const def = getSabCardDef(cid);
              if (!def || def.kind !== 'path') continue;
              for (const rotated of [false, true]) {
                const spots = getValidPlacementsForCard(board, cid, rotated);
                for (const spot of spots) {
                  let score = 0;
                  if (isSaboteur) {
                    score = (def.isDeadEnd ? 50 : 0) + (8 - spot.x) * 2;
                  } else {
                    if (def.isDeadEnd) {
                      score = -40;
                    } else {
                      score =
                        spot.x * 10 +
                        def.links.length * 4 +
                        (currentBot.role === 'sab_geologist' && def.hasCrystal
                          ? 35
                          : 0);
                    }
                  }
                  if (!bestMove || score > bestMove.score) {
                    bestMove = {
                      cardId: cid,
                      x: spot.x,
                      y: spot.y,
                      rotated,
                      score,
                    };
                  }
                }
              }
            }

            if (bestMove && (bestMove.score >= 0 || isSaboteur)) {
              await playSaboteurPathTile(
                activeRoom.id,
                currentBot.id,
                bestMove.cardId,
                bestMove.x,
                bestMove.y,
                bestMove.rotated
              );
              return;
            }
          }

          // 4. Try useful action card (break tool / jail / theft / map)
          const others = players.filter((p) => p.id !== currentBot.id);
          for (const cid of hand) {
            const def = getSabCardDef(cid);
            if (!def || def.kind !== 'action') continue;
            if (def.actionType === 'break_tool' && def.tools?.[0]) {
              const tool = def.tools[0];
              const victim = others.find(
                (p) => !(p.sabBrokenTools || []).includes(tool)
              );
              if (victim) {
                await playSaboteurActionCard(
                  activeRoom.id,
                  currentBot.id,
                  cid,
                  {
                    targetPlayerId: victim.id,
                  }
                );
                return;
              }
            } else if (def.actionType === 'jail') {
              const victim = others.find((p) => !p.sabJailed);
              if (victim) {
                await playSaboteurActionCard(
                  activeRoom.id,
                  currentBot.id,
                  cid,
                  {
                    targetPlayerId: victim.id,
                  }
                );
                return;
              }
            } else if (def.actionType === 'theft' && !currentBot.sabHasTheft) {
              await playSaboteurActionCard(
                activeRoom.id,
                currentBot.id,
                cid,
                {}
              );
              return;
            } else if (def.actionType === 'map') {
              const slotIdx = Math.floor(Math.random() * 3);
              await playSaboteurActionCard(
                activeRoom.id,
                currentBot.id,
                cid,
                {
                  goalSlotIndex: slotIdx,
                }
              );
              return;
            }
          }

          // 5. Fallback: discard 1 card and draw
          await discardSaboteurCards(activeRoom.id, currentBot.id, [hand[0]]);
        } catch {
          // Ignore transient race errors
        }
      }, 900 + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }

    // Bot Theft Resolution during saboteur_round_end
    if (
      activeRoom.status === 'saboteur_round_end' &&
      (activeRoom.sabPendingTheftIds?.length || 0) > 0
    ) {
      const nextThiefId = activeRoom.sabPendingTheftIds![0];
      const botThief = players.find((p) => p.id === nextThiefId);
      if (!botThief || !isAutoControlledSeat(botThief, currentUid)) return;

      const timer = window.setTimeout(async () => {
        const scores = activeRoom.sabGoldScores || {};
        const richVictims = players
          .filter((p) => p.id !== botThief.id && (scores[p.id] ?? 0) > 0)
          .sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
        await executeSaboteurTheft(
          activeRoom.id,
          botThief.id,
          richVictims[0]?.id ?? null
        );
      }, 1100 + failoverOffsetMs);

      return () => window.clearTimeout(timer);
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.sabCurrentPlayerId,
    activeRoom?.sabTurnIndex,
    activeRoom?.sabPendingTheftIds,
    activeRoom?.sabBoard,
    activeRoom?.sabGoldScores,
    players,
    isHost,
    isIpadBoardView,
    currentUid,
  ]);

  return audio;
}
