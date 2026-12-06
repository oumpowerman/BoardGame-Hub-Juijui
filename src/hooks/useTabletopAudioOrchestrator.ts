import { useCallback, useEffect, useRef, useState } from 'react';
import { FirestorePlayer, FirestoreRoom } from '../firebase/tableService';
import {
  TtsStatusSnapshot,
  thaiGameMaster,
} from '../utils/thaiGameMasterTTS';
import { tableAudio } from '../utils/tableAudio';

/**
 * 3-Tier Audio Priority System:
 * - CRITICAL_PHASE: Phase transitions, round end, game over. Preempts/clears any active lower-priority speech queue immediately.
 * - GAME_EVENT: Card actions, sabotage, vote reveals. Queues smoothly behind active narration without cutting off ongoing phase callouts.
 * - AMBIENT_TICK: Countdown timer ticks & subtle UI feedback. Plays strictly on the SFX channel without touching the speech queue.
 */
export type AudioPriorityTier =
  | 'CRITICAL_PHASE'
  | 'GAME_EVENT'
  | 'AMBIENT_TICK';

export type NarrationPayload =
  | {
      kind: 'clip';
      clipId: string;
      dynamicText?: string;
      dynamicPosition?: 'before' | 'after';
    }
  | {
      kind: 'text';
      text: string;
      rate?: number;
      pitch?: number;
    };

export interface PhaseAudioInstruction {
  /** Unique deduplication key for this phase state (e.g. `${room.id}_${room.status}_r${round}`) */
  phaseKey: string;
  /** Defaults to CRITICAL_PHASE (interrupts pending lower-priority speech) */
  priority?: AudioPriorityTier;
  /** Synthesized SFX callback executed if SFX channel is enabled */
  playSfx?: () => void;
  /** Thai GM voice narration executed if GM Voice channel is enabled */
  narration?: NarrationPayload;
}

export interface EventAudioInstruction {
  /** Unique deduplication event ID */
  eventId: string;
  /** Optional player UID who triggered the action (allows tactile SFX on actor's device too) */
  actorId?: string;
  /** If true, also triggers playSfx on the acting player's mobile device */
  playSfxOnActorDevice?: boolean;
  /** Defaults to GAME_EVENT (non-interrupting queue) */
  priority?: AudioPriorityTier;
  /** Synthesized SFX callback */
  playSfx?: () => void;
  /** Optional Thai GM voice callout */
  narration?: NarrationPayload;
}

export interface TabletopGameAudioPack {
  /** Resolves whether iPad board is connected and which speaker mode ('ipad' | 'host') is active */
  resolveSpeakerState: (room: FirestoreRoom) => {
    isIpadConnected: boolean;
    speakerMode: 'ipad' | 'host';
  };
  /** Persists speaker mode toggle to Firestore */
  persistSpeakerMode: (
    roomId: string,
    nextMode: 'ipad' | 'host'
  ) => Promise<void>;
  /** Resolves phase-level announcement & SFX when room phase/round changes */
  resolvePhaseAudio: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ) => PhaseAudioInstruction | null;
  /** Resolves event-level SFX & dramatic GM callouts when room lastEvent updates */
  resolveEventAudio?: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ) => EventAudioInstruction | null;
  /** Resolves replay announcement text when user taps "Replay GM Announcement" */
  resolveReplayText: (
    room: FirestoreRoom,
    players: FirestorePlayer[]
  ) => string;
  /** Clip ID or text used when user taps "Test GM Voice & SFX" in the lobby */
  testVoice: {
    clipId?: string;
    text?: string;
    playSfx?: () => void;
  };
}

export interface UseTabletopAudioOrchestratorProps {
  activeRoom: FirestoreRoom | null;
  players: FirestorePlayer[];
  currentUid: string;
  isIpadBoardView: boolean;
  audioPack: TabletopGameAudioPack;
}

export interface TabletopAudioOrchestratorState {
  isVoiceEnabled: boolean;
  setIsVoiceEnabled: (enabled: boolean) => void;
  isSfxEnabled: boolean;
  setIsSfxEnabled: (enabled: boolean) => void;
  ttsSnapshot: TtsStatusSnapshot;
  isIpadConnected: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  isDesignatedSpeaker: boolean;
  shouldSpeakOnThisDevice: boolean;
  shouldPlaySfxOnThisDevice: boolean;
  testGmVoice: () => void;
  replayCurrentAnnouncement: () => void;
  toggleSpeakerMode: () => Promise<void>;
  dispatchNarration: (
    narration: NarrationPayload,
    dedupeKey: string,
    priority?: AudioPriorityTier
  ) => void;
  dispatchSfx: (sfxFn: () => void) => void;
}

export function useTabletopAudioOrchestrator({
  activeRoom,
  players,
  currentUid,
  isIpadBoardView,
  audioPack,
}: UseTabletopAudioOrchestratorProps): TabletopAudioOrchestratorState {
  const [isVoiceEnabled, setIsVoiceEnabledState] = useState<boolean>(() =>
    thaiGameMaster.isEnabled()
  );
  const [isSfxEnabled, setIsSfxEnabledState] = useState<boolean>(() =>
    tableAudio.isSfxEnabled()
  );
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsStatusSnapshot>(() =>
    thaiGameMaster.getStatusSnapshot()
  );

  const lastPhaseKeyRef = useRef<string>('');
  const lastEventIdRef = useRef<string>('');

  const setIsVoiceEnabled = useCallback((enabled: boolean) => {
    setIsVoiceEnabledState(enabled);
    thaiGameMaster.setEnabled(enabled);
  }, []);

  const setIsSfxEnabled = useCallback((enabled: boolean) => {
    setIsSfxEnabledState(enabled);
    tableAudio.setSfxEnabled(enabled);
  }, []);

  const isHost = activeRoom?.hostId === currentUid;
  const speakerState = activeRoom
    ? audioPack.resolveSpeakerState(activeRoom)
    : { isIpadConnected: false, speakerMode: 'host' as const };

  const isIpadConnected = speakerState.isIpadConnected;
  const activeSpeakerMode: 'ipad' | 'host' = isIpadConnected
    ? speakerState.speakerMode === 'host'
      ? 'host'
      : 'ipad'
    : 'host';

  const isDesignatedSpeaker = activeRoom
    ? isIpadConnected
      ? activeSpeakerMode === 'host'
        ? isHost
        : isIpadBoardView
      : isHost
    : false;

  const shouldSpeakOnThisDevice = isVoiceEnabled && isDesignatedSpeaker;
  const shouldPlaySfxOnThisDevice = isSfxEnabled && isDesignatedSpeaker;

  // Subscribe to ThaiGameMasterTTS status snapshots
  useEffect(() => {
    const unsub = thaiGameMaster.subscribeStatus(setTtsSnapshot);
    return () => unsub();
  }, []);

  // Passive audio unlock on first pointer/keyboard gesture inside active room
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

  const dispatchNarration = useCallback(
    (
      narration: NarrationPayload,
      dedupeKey: string,
      priority: AudioPriorityTier = 'GAME_EVENT'
    ) => {
      if (!isVoiceEnabled) return;
      const shouldInterrupt = priority === 'CRITICAL_PHASE';

      if (narration.kind === 'clip') {
        thaiGameMaster.speakClip(
          narration.clipId,
          dedupeKey,
          narration.dynamicText,
          shouldInterrupt,
          narration.dynamicPosition ?? 'after'
        );
      } else {
        thaiGameMaster.speak(
          narration.text,
          dedupeKey,
          narration.rate ?? 0.98,
          narration.pitch ?? 1.0,
          shouldInterrupt
        );
      }
    },
    [isVoiceEnabled]
  );

  const dispatchSfx = useCallback(
    (sfxFn: () => void) => {
      if (!isSfxEnabled) return;
      sfxFn();
    },
    [isSfxEnabled]
  );

  // 1. Phase-Level Priority Audio Orchestration
  useEffect(() => {
    if (!activeRoom || activeRoom.status === 'lobby') {
      lastPhaseKeyRef.current = '';
      lastEventIdRef.current = '';
      return;
    }

    if (!isDesignatedSpeaker) return;

    const instruction = audioPack.resolvePhaseAudio(activeRoom, players);
    if (!instruction) return;

    if (lastPhaseKeyRef.current === instruction.phaseKey) return;
    lastPhaseKeyRef.current = instruction.phaseKey;

    if (instruction.playSfx && isSfxEnabled) {
      instruction.playSfx();
    }

    if (instruction.narration && isVoiceEnabled) {
      dispatchNarration(
        instruction.narration,
        instruction.phaseKey,
        instruction.priority ?? 'CRITICAL_PHASE'
      );
    }
  }, [
    activeRoom,
    players,
    isDesignatedSpeaker,
    isSfxEnabled,
    isVoiceEnabled,
    audioPack,
    dispatchNarration,
  ]);

  // 2. Event-Level Audio Orchestration
  useEffect(() => {
    if (!activeRoom || !audioPack.resolveEventAudio) return;
    const instruction = audioPack.resolveEventAudio(activeRoom, players);
    if (!instruction) return;

    if (lastEventIdRef.current === instruction.eventId) return;
    lastEventIdRef.current = instruction.eventId;

    const canPlaySfxHere =
      isSfxEnabled &&
      (isDesignatedSpeaker ||
        (Boolean(instruction.playSfxOnActorDevice) &&
          instruction.actorId === currentUid));

    if (canPlaySfxHere && instruction.playSfx) {
      instruction.playSfx();
    }

    if (
      instruction.narration &&
      shouldSpeakOnThisDevice &&
      activeRoom.status !== 'lobby'
    ) {
      dispatchNarration(
        instruction.narration,
        instruction.eventId,
        instruction.priority ?? 'GAME_EVENT'
      );
    }
  }, [
    activeRoom,
    players,
    currentUid,
    isDesignatedSpeaker,
    isSfxEnabled,
    shouldSpeakOnThisDevice,
    audioPack,
    dispatchNarration,
  ]);

  const testGmVoice = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) {
      setIsVoiceEnabled(true);
    }
    if (isSfxEnabled && audioPack.testVoice.playSfx) {
      audioPack.testVoice.playSfx();
    }
    if (audioPack.testVoice.clipId) {
      thaiGameMaster.speakClip(
        audioPack.testVoice.clipId,
        `${audioPack.testVoice.clipId}_${Date.now()}`,
        undefined,
        true
      );
    } else if (audioPack.testVoice.text) {
      thaiGameMaster.speak(
        audioPack.testVoice.text,
        `test_voice_${Date.now()}`,
        0.96,
        1.0,
        true
      );
    }
  }, [audioPack.testVoice, isSfxEnabled, isVoiceEnabled, setIsVoiceEnabled]);

  const replayCurrentAnnouncement = useCallback(() => {
    thaiGameMaster.unlockFromUserGesture();
    if (!isVoiceEnabled) {
      setIsVoiceEnabled(true);
    }

    if (!activeRoom || activeRoom.status === 'lobby') {
      testGmVoice();
      return;
    }

    const replayText = audioPack.resolveReplayText(activeRoom, players);
    thaiGameMaster.speak(
      replayText,
      `replay_${activeRoom.id}_${Date.now()}`,
      0.96,
      1.0,
      true
    );
  }, [activeRoom, audioPack, isVoiceEnabled, players, setIsVoiceEnabled, testGmVoice]);

  const toggleSpeakerMode = useCallback(async () => {
    if (!activeRoom) return;
    thaiGameMaster.unlockFromUserGesture();
    const nextMode: 'ipad' | 'host' =
      activeSpeakerMode === 'host' ? 'ipad' : 'host';
    await audioPack.persistSpeakerMode(activeRoom.id, nextMode);
  }, [activeRoom, activeSpeakerMode, audioPack]);

  return {
    isVoiceEnabled,
    setIsVoiceEnabled,
    isSfxEnabled,
    setIsSfxEnabled,
    ttsSnapshot,
    isIpadConnected,
    activeSpeakerMode,
    isDesignatedSpeaker,
    shouldSpeakOnThisDevice,
    shouldPlaySfxOnThisDevice,
    testGmVoice,
    replayCurrentAnnouncement,
    toggleSpeakerMode,
    dispatchNarration,
    dispatchSfx,
  };
}
