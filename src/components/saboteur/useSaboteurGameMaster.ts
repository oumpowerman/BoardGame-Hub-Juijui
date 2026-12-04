import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FirestorePlayer,
  FirestoreRoom,
  discardSaboteurCards,
  executeSaboteurTheft,
  isAutoControlledSeat,
  playSaboteurActionCard,
  playSaboteurPathTile,
  updateSaboteurSpeakerMode,
} from '../../firebase/tableService';
import {
  TtsStatusSnapshot,
  thaiGameMaster,
} from '../../utils/thaiGameMasterTTS';
import { tableAudio } from '../../utils/tableAudio';
import { getSabCardDef } from '../../data/saboteurCards';
import {
  SabBoardMap,
  getValidPlacementsForCard,
} from '../../utils/saboteurEngine';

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

export function useSaboteurGameMaster({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
}: UseSaboteurGameMasterProps) {
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(true);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsStatusSnapshot>(() =>
    thaiGameMaster.getStatusSnapshot()
  );

  const lastPhaseKeyRef = useRef<string>('');
  const lastEventIdRef = useRef<string>('');

  const isHost = activeRoom?.hostId === currentUid;
  const activeSpeakerMode: 'ipad' | 'host' = activeRoom?.sabIpadConnected
    ? activeRoom.sabSpeakerMode === 'host'
      ? 'host'
      : 'ipad'
    : 'host';

  const isDesignatedSpeaker = activeRoom
    ? activeRoom.sabIpadConnected
      ? activeSpeakerMode === 'host'
        ? isHost
        : isIpadBoardView
      : isHost
    : false;

  const shouldSpeakOnThisDevice = isVoiceEnabled && isDesignatedSpeaker;

  // Subscribe to TTS status
  useEffect(() => {
    const unsub = thaiGameMaster.subscribeStatus(setTtsSnapshot);
    return () => unsub();
  }, []);

  // Passive unlock on first pointer/keyboard gesture
  useEffect(() => {
    if (!activeRoom || typeof window === 'undefined') return;
    const unlock = () => {
      thaiGameMaster.unlockFromUserGesture();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [activeRoom?.id]);

  // Cancel lingering speech on unmount
  useEffect(() => {
    return () => {
      thaiGameMaster.cancel();
    };
  }, []);

  // 1. Phase-level Thai GM Narration
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') {
      lastPhaseKeyRef.current = '';
      lastEventIdRef.current = '';
      return;
    }
    if (!shouldSpeakOnThisDevice) return;

    const round = activeRoom.sabRoundNumber || 1;
    const phaseKey = `${activeRoom.id}_${activeRoom.status}_r${round}`;
    if (lastPhaseKeyRef.current === phaseKey) return;
    lastPhaseKeyRef.current = phaseKey;

    if (activeRoom.status === 'saboteur_role_deal') {
      tableAudio.playDiceRoll();
      thaiGameMaster.speakClip(
        'sab_role_deal',
        phaseKey,
        `รอบที่ ${round}`,
        true,
        'before'
      );
    } else if (activeRoom.status === 'saboteur_playing') {
      tableAudio.playMorningGong();
      const firstPlayer = players.find(
        (p) => p.id === activeRoom.sabCurrentPlayerId
      );
      thaiGameMaster.speakClip(
        'sab_playing_start',
        phaseKey,
        firstPlayer ? `เริ่มเทิร์นแรกที่คุณ ${firstPlayer.name}` : undefined,
        true,
        'after'
      );
    } else if (activeRoom.status === 'saboteur_round_end') {
      const faction = activeRoom.sabRoundSummary?.winnerFaction;
      if (faction === 'saboteur') {
        tableAudio.playDramaticReveal(false);
        thaiGameMaster.speakClip('sab_round_saboteurs_win', phaseKey, undefined, true);
      } else {
        tableAudio.playGoldFoundFanfare();
        thaiGameMaster.speakClip(
          'sab_goal_gold',
          phaseKey,
          activeRoom.sabRoundSummary?.winnerSummaryTh,
          true,
          'after'
        );
      }
    } else if (activeRoom.status === 'saboteur_game_over') {
      tableAudio.playGoldFoundFanfare();
      const scores = activeRoom.sabGoldScores || {};
      const sorted = [...players].sort(
        (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0)
      );
      const champ = sorted[0];
      thaiGameMaster.speakClip(
        'sab_game_over',
        phaseKey,
        champ
          ? `ผู้ชนะคือคุณ ${champ.name} ด้วยทองคำ ${scores[champ.id] ?? 0} ก้อน!`
          : undefined,
        true,
        'after'
      );
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.sabRoundNumber,
    activeRoom?.sabCurrentPlayerId,
    activeRoom?.sabRoundSummary?.winnerFaction,
    activeRoom?.sabRoundSummary?.winnerSummaryTh,
    activeRoom?.sabGoldScores,
    players,
    shouldSpeakOnThisDevice,
  ]);

  // 2. Event-level SFX + Dramatic GM Callouts during saboteur_playing
  useEffect(() => {
    if (!activeRoom || !activeRoom.sabLastEvent) return;
    const evt = activeRoom.sabLastEvent;
    if (lastEventIdRef.current === evt.id) return;
    lastEventIdRef.current = evt.id;

    // Play tactile mining SFX on the designated speaker (or on the acting player's phone)
    if (isDesignatedSpeaker || evt.actorId === currentUid) {
      playEventSfx(evt.type);
    }

    if (!shouldSpeakOnThisDevice || activeRoom.status !== 'saboteur_playing') {
      return;
    }

    // Dramatic events get GM voice callouts (non-interrupting queue so rapid turns stay smooth)
    if (evt.type === 'goal_stone') {
      thaiGameMaster.speakClip('sab_goal_stone', evt.id, undefined, false);
    } else if (evt.type === 'rockfall') {
      thaiGameMaster.speakClip('sab_rockfall', evt.id, undefined, false);
    } else if (evt.type === 'break_tool') {
      thaiGameMaster.speakClip('sab_sabotage', evt.id, undefined, false);
    } else if (evt.type === 'jail') {
      thaiGameMaster.speakClip('sab_jail', evt.id, undefined, false);
    }
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.sabLastEvent,
    currentUid,
    isDesignatedSpeaker,
    shouldSpeakOnThisDevice,
  ]);

  // 3. Automated Practice Bot AI Controller (Runs on Host / iPad with smooth 850ms thinking delay)
  useEffect(() => {
    if (!activeRoom) return;
    const isPrimaryController =
      (isHost || isIpadBoardView) &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible';
    const failoverOffsetMs = isPrimaryController ? 0 : 2200;

    // 3A. Bot Turn during saboteur_playing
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
              (cid) => getSabCardDef(cid)?.kind === 'action' &&
                (getSabCardDef(cid) as { actionType?: string })?.actionType === 'free_jail'
            );
            if (freeCard) {
              await playSaboteurActionCard(activeRoom.id, currentBot.id, freeCard, {
                targetPlayerId: currentBot.id,
              });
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
              await playSaboteurActionCard(activeRoom.id, currentBot.id, fixCard, {
                targetPlayerId: currentBot.id,
                toolToFix: tool,
              });
              return;
            }
            // Or discard 2 cards to repair if hand >= 2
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
                    // Saboteurs prefer dead-ends near the front or digging backward
                    score = (def.isDeadEnd ? 50 : 0) + (8 - spot.x) * 2;
                  } else {
                    // Diggers prefer open paths pushing right toward x=8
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
                await playSaboteurActionCard(activeRoom.id, currentBot.id, cid, {
                  targetPlayerId: victim.id,
                });
                return;
              }
            } else if (def.actionType === 'jail') {
              const victim = others.find((p) => !p.sabJailed);
              if (victim) {
                await playSaboteurActionCard(activeRoom.id, currentBot.id, cid, {
                  targetPlayerId: victim.id,
                });
                return;
              }
            } else if (def.actionType === 'theft' && !currentBot.sabHasTheft) {
              await playSaboteurActionCard(activeRoom.id, currentBot.id, cid, {});
              return;
            } else if (def.actionType === 'map') {
              const slotIdx = Math.floor(Math.random() * 3);
              await playSaboteurActionCard(activeRoom.id, currentBot.id, cid, {
                goalSlotIndex: slotIdx,
              });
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

    // 3B. Bot Theft Resolution during saboteur_round_end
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

  const testGmVoice = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) setIsVoiceEnabled(true);
    thaiGameMaster.setEnabled(true);
    tableAudio.playMineDig();
    thaiGameMaster.speakClip('sab_test', `sab_test_${Date.now()}`, undefined, true);
  }, [isVoiceEnabled]);

  const replayCurrentAnnouncement = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) setIsVoiceEnabled(true);
    thaiGameMaster.setEnabled(true);

    if (!activeRoom || activeRoom.status === 'lobby') {
      testGmVoice();
      return;
    }

    const evtSummary = activeRoom.sabLastEvent?.summaryTh;
    const currentTurnPlayer = players.find(
      (p) => p.id === activeRoom.sabCurrentPlayerId
    );
    const replayText =
      activeRoom.status === 'saboteur_playing' && currentTurnPlayer
        ? `${evtSummary ? `${evtSummary} — ` : ''}ขณะนี้ถึงเทิร์นของคุณ ${currentTurnPlayer.name}`
        : evtSummary || 'เกมซาโบทัวสองกำลังดำเนินอยู่';

    thaiGameMaster.speak(replayText, `sab_replay_${Date.now()}`, 0.95, 1.0, true);
  }, [activeRoom, isVoiceEnabled, players, testGmVoice]);

  const toggleSpeakerMode = useCallback(async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    const nextMode: 'ipad' | 'host' =
      activeSpeakerMode === 'host' ? 'ipad' : 'host';
    await updateSaboteurSpeakerMode(activeRoom.id, nextMode);
  }, [activeRoom, activeSpeakerMode]);

  return {
    isVoiceEnabled,
    setIsVoiceEnabled,
    ttsSnapshot,
    activeSpeakerMode,
    isDesignatedSpeaker,
    shouldSpeakOnThisDevice,
    testGmVoice,
    replayCurrentAnnouncement,
    toggleSpeakerMode,
  };
}
