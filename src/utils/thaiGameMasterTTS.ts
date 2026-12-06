// Thai Game Master Hybrid AI Voice & Dynamic Callout Orchestrator for In-Person Tabletop Mode
import { tableAudio } from './tableAudio';
import { audioPlaybackEngine } from './audioPlaybackEngine';
import {
  GM_VOICE_BY_CLIP_ID,
  GM_VOICE_BY_EXACT_TEXT,
  getGmVoiceAudioUrl,
} from '../data/gmVoiceManifest';

export type TtsAudioStatus =
  | 'ready'
  | 'needs_unlock'
  | 'no_thai_voice'
  | 'unsupported';

export interface TtsStatusSnapshot {
  status: TtsAudioStatus;
  isUnlocked: boolean;
  isSpeaking: boolean;
  hasThaiVoice: boolean;
}

interface QueueSegment {
  kind: 'ai_clip' | 'tts_text';
  clipId?: string;
  text: string;
  rate: number;
  pitch: number;
}

const VOICE_STORAGE_KEY = 'boardgame_tabletop_voice_enabled';
const MAX_PENDING_QUEUE_SEGMENTS = 4;

class ThaiGameMasterTTS {
  private enabled: boolean = true;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private unlockedByGesture: boolean = false;
  private isSpeakingNow: boolean = false;
  private status: TtsAudioStatus = 'needs_unlock';
  private lastSpokenKey: string = '';
  private statusListeners = new Set<(snapshot: TtsStatusSnapshot) => void>();

  private speechQueue: QueueSegment[] = [];
  private isProcessingQueue: boolean = false;
  private queueGeneration: number = 0;
  private nextQueueTimerId: number | null = null;
  private globalListenersAttached: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(VOICE_STORAGE_KEY);
        if (saved === 'false') {
          this.enabled = false;
        }
      } catch {
        // Ignore storage errors
      }
      if ('speechSynthesis' in window) {
        this.initVoice();
        window.speechSynthesis.onvoiceschanged = () => {
          this.initVoice();
        };
      }
      this.attachGlobalGestureKeepAlive();
      this.refreshStatus();
    }
  }

  /**
   * Passively keeps the shared Web Audio context unlocked across ALL games
   * on user taps/keys and when returning from background tabs without interrupting active audio.
   */
  private attachGlobalGestureKeepAlive() {
    if (this.globalListenersAttached || typeof window === 'undefined') return;
    this.globalListenersAttached = true;

    const handleGesture = () => {
      this.unlockFromUserGesture();
    };

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const ctx = tableAudio.getSharedContext();
        if (ctx && ctx.state !== 'running') {
          ctx.resume().catch(() => {});
        }
      }
    };

    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
  }

  private initVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.refreshStatus();
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    const thaiVoice =
      voices.find((v) => v.lang === 'th-TH' || v.lang.startsWith('th')) ||
      voices.find((v) => v.name.toLowerCase().includes('thai')) ||
      null;
    this.selectedVoice = thaiVoice;
    this.refreshStatus();
  }

  private refreshStatus() {
    if (typeof window === 'undefined') {
      this.status = 'unsupported';
    } else if (!this.unlockedByGesture) {
      this.status = 'needs_unlock';
    } else {
      this.status = 'ready';
    }
    this.emitStatus();
  }

  private emitStatus() {
    const snap = this.getStatusSnapshot();
    this.statusListeners.forEach((cb) => {
      try {
        cb(snap);
      } catch {
        // Ignore subscriber error
      }
    });
  }

  public getStatusSnapshot(): TtsStatusSnapshot {
    return {
      status: this.status,
      isUnlocked: this.unlockedByGesture,
      isSpeaking: this.isSpeakingNow,
      hasThaiVoice: Boolean(this.selectedVoice),
    };
  }

  public subscribeStatus(
    listener: (snapshot: TtsStatusSnapshot) => void
  ): () => void {
    this.statusListeners.add(listener);
    listener(this.getStatusSnapshot());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined';
  }

  public isSpeechSynthesisSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOICE_STORAGE_KEY, String(val));
      } catch {
        // Ignore storage error
      }
    }
    if (!val) {
      this.cancel();
    }
  }

  public getVolume(): number {
    return audioPlaybackEngine.getVolume();
  }

  public setVolume(val: number) {
    audioPlaybackEngine.setVolume(val);
  }

  /**
   * Non-destructively unlocks Web Audio & one-time silent HTMLAudio primer on user gesture.
   * Safe to call on every pointerdown/touchstart: never pauses or mutates active playback.
   */
  public unlockFromUserGesture(): TtsStatusSnapshot {
    audioPlaybackEngine.unlockFromGesture();

    const wasUnlocked = this.unlockedByGesture;
    this.unlockedByGesture = true;

    if (!wasUnlocked) {
      this.initVoice();
      this.refreshStatus();
    }
    return this.getStatusSnapshot();
  }

  private clearQueueTimer() {
    if (this.nextQueueTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.nextQueueTimerId);
      this.nextQueueTimerId = null;
    }
  }

  public cancel() {
    this.queueGeneration += 1;
    this.clearQueueTimer();
    this.speechQueue = [];
    this.isProcessingQueue = false;
    this.isSpeakingNow = false;
    this.lastSpokenKey = '';
    audioPlaybackEngine.stop();
    this.emitStatus();
  }

  private enqueueSegments(segments: QueueSegment[], interrupt: boolean) {
    if (interrupt) {
      this.cancel();
    } else if (this.speechQueue.length >= MAX_PENDING_QUEUE_SEGMENTS) {
      // Drop stale backlog if rapid game phases/turns arrived faster than narration finished
      this.speechQueue = this.speechQueue.slice(-2);
    }

    this.speechQueue.push(...segments);

    if (!this.isProcessingQueue) {
      void this.processNextInQueue(this.queueGeneration);
    }
  }

  /**
   * Enqueues a pre-generated AI voice clip (by clipId) followed by an optional
   * dynamic player name / secret word callout played through the unified audio engine.
   */
  public speakClip(
    clipId: string,
    dedupeKey?: string,
    dynamicCalloutText?: string,
    interrupt: boolean = false,
    calloutPosition: 'after' | 'before' = 'after'
  ) {
    if (!this.enabled) return;
    const effectiveKey = dedupeKey || clipId;
    if (effectiveKey && this.lastSpokenKey === effectiveKey) {
      return;
    }

    const clipDef = GM_VOICE_BY_CLIP_ID[clipId];
    const clipSegment: QueueSegment = {
      kind: 'ai_clip',
      clipId,
      text: clipDef?.text || '',
      rate: 0.95,
      pitch: 1.0,
    };

    const calloutSegment: QueueSegment | null =
      dynamicCalloutText && dynamicCalloutText.trim()
        ? {
            kind: 'tts_text',
            text: dynamicCalloutText.trim(),
            rate: 0.96,
            pitch: 1.0,
          }
        : null;

    const segments: QueueSegment[] =
      calloutSegment && calloutPosition === 'before'
        ? [calloutSegment, clipSegment]
        : calloutSegment
        ? [clipSegment, calloutSegment]
        : [clipSegment];

    this.enqueueSegments(segments, interrupt);
    if (effectiveKey) {
      this.lastSpokenKey = effectiveKey;
    }
  }

  /**
   * Speak a Thai phrase. Automatically upgrades to pre-generated AI audio
   * if the text matches a known GM script in GM_VOICE_MANIFEST.
   */
  public speak(
    text: string,
    dedupeKey?: string,
    rate: number = 0.95,
    pitch: number = 1.0,
    interrupt: boolean = false
  ) {
    if (!this.enabled || !text.trim()) return;
    if (dedupeKey && this.lastSpokenKey === dedupeKey) return;

    const matchedClip = GM_VOICE_BY_EXACT_TEXT[text.trim()];
    if (matchedClip) {
      this.speakClip(matchedClip.clipId, dedupeKey, undefined, interrupt);
      return;
    }

    this.enqueueSegments(
      [
        {
          kind: 'tts_text',
          text: text.trim(),
          rate,
          pitch,
        },
      ],
      interrupt
    );

    if (dedupeKey) {
      this.lastSpokenKey = dedupeKey;
    }
  }

  private async processNextInQueue(generation: number) {
    if (generation !== this.queueGeneration) return;
    this.clearQueueTimer();

    if (this.speechQueue.length === 0) {
      this.isProcessingQueue = false;
      this.isSpeakingNow = false;
      this.emitStatus();
      return;
    }

    this.isProcessingQueue = true;
    const item = this.speechQueue.shift();
    if (!item) {
      this.isProcessingQueue = false;
      this.isSpeakingNow = false;
      this.emitStatus();
      return;
    }

    const callbacks = {
      onUnlockDetected: () => {
        if (generation !== this.queueGeneration) return;
        this.unlockedByGesture = true;
      },
      onStart: () => {
        if (generation !== this.queueGeneration) return;
        this.isSpeakingNow = true;
        this.refreshStatus();
      },
      onNeedsUnlock: () => {
        if (generation !== this.queueGeneration) return;
        this.unlockedByGesture = false;
        this.status = 'needs_unlock';
        this.emitStatus();
      },
    };

    if (item.kind === 'ai_clip' && item.clipId) {
      const staticUrl = getGmVoiceAudioUrl(item.clipId);
      const apiFallbackUrl = `/api/tts/gm/${item.clipId}`;

      const result = await audioPlaybackEngine.playAudioUrls(
        [staticUrl, apiFallbackUrl],
        callbacks,
        8000
      );

      if (generation !== this.queueGeneration || result.cancelled) return;

      // Only fall back to device SpeechSynthesis if both static file & API failed (and not blocked by autoplay lock)
      if (!result.played && !result.needsUnlock && item.text.trim()) {
        if (!this.selectedVoice) this.initVoice();
        await audioPlaybackEngine.playSpeechSynthesisFallback(
          item.text,
          this.selectedVoice,
          item.rate,
          item.pitch,
          callbacks
        );
      }
    } else if (item.text.trim()) {
      // Unified audio pipeline: play dynamic Thai callout via /api/tts/speak on the same Web Audio context
      // to avoid OS audio-session fighting & Chrome SpeechSynthesis GC dropouts.
      const speakUrl = `/api/tts/speak?text=${encodeURIComponent(item.text.trim())}`;
      const result = await audioPlaybackEngine.playAudioUrls(
        [speakUrl],
        callbacks,
        5000
      );

      if (generation !== this.queueGeneration || result.cancelled) return;

      if (!result.played && !result.needsUnlock && this.isSpeechSynthesisSupported()) {
        if (!this.selectedVoice) this.initVoice();
        await audioPlaybackEngine.playSpeechSynthesisFallback(
          item.text,
          this.selectedVoice,
          item.rate,
          item.pitch,
          callbacks
        );
      }
    }

    if (generation !== this.queueGeneration) return;

    this.isSpeakingNow = false;
    this.emitStatus();

    const delayMs = this.speechQueue.length > 0 ? 120 : 0;
    if (delayMs > 0) {
      this.nextQueueTimerId = window.setTimeout(() => {
        this.nextQueueTimerId = null;
        void this.processNextInQueue(generation);
      }, delayMs);
    } else {
      this.isProcessingQueue = false;
    }
  }

  // ==========================================================================
  // 1. Dying Message (เบาะแสมรณะ) Scripted Moments
  // ==========================================================================

  public speakDyingMessagePhase(
    clipId: string,
    dedupeKey: string,
    dynamicCalloutText?: string,
    interrupt: boolean = false,
    calloutPosition: 'after' | 'before' = 'after'
  ) {
    this.speakClip(clipId, dedupeKey, dynamicCalloutText, interrupt, calloutPosition);
  }

  public testDyingMessageVoice() {
    this.unlockFromUserGesture();
    tableAudio.playWakeChime(3);
    this.speakClip('dm_test', `test_dm_voice_${Date.now()}`, undefined, true);
  }

  // ==========================================================================
  // 2. Cheese Thief (หนูขโมยชีส) Scripted Moments
  // ==========================================================================

  public speakNightBegins() {
    tableAudio.playSleepChime();
    this.speakClip('ct_night_begins', `night_begins_${Date.now()}`, undefined, true);
  }

  public speakHourWake(hour: number) {
    const clamped = Math.max(1, Math.min(6, hour));
    tableAudio.playWakeChime(clamped);
    this.speakClip(`ct_wake_${clamped}`, `hour_wake_${clamped}`);
  }

  public speakHourSleep(hour: number) {
    const clamped = Math.max(1, Math.min(6, hour));
    tableAudio.playSleepChime();
    this.speakClip(`ct_sleep_${clamped}`, `hour_sleep_${clamped}`);
  }

  public speakFollowerThiefSelect() {
    this.speakClip('ct_follower_select', 'follower_thief_select');
  }

  public speakFollowersMeet() {
    this.speakClip('ct_followers_meet', 'followers_meet');
  }

  public speakMorningWake() {
    tableAudio.playMorningGong();
    this.speakClip('ct_morning_wake', 'morning_wake', undefined, true);
  }

  public testVoice() {
    this.unlockFromUserGesture();
    tableAudio.playHourChime(3);
    this.speakClip('ct_test', `test_voice_${Date.now()}`, undefined, true);
  }

  // ==========================================================================
  // 3. Insider (จอมบงการคำใบ้) Scripted Moments
  // ==========================================================================

  public speakInsiderMasterWordCheck() {
    tableAudio.playHourChime(2);
    this.speakClip('ins_master_check', `insider_master_word_check_${Date.now()}`, undefined, true);
  }

  public speakInsiderMasterCloseEyes() {
    tableAudio.playSleepChime();
    this.speakClip('ins_master_close', 'insider_master_close_eyes');
  }

  public speakInsiderWakeToPeekWord() {
    tableAudio.playHourChime(4);
    this.speakClip('ins_insider_wake', 'insider_wake_peek');
  }

  public speakInsiderCloseEyes() {
    tableAudio.playSleepChime();
    this.speakClip('ins_insider_close', 'insider_close_eyes');
  }

  public speakInsiderQuizStart() {
    tableAudio.playMorningGong();
    this.speakClip('ins_quiz_start', 'insider_quiz_start', undefined, true);
  }

  public speakInsiderWordGuessed(guesserName: string) {
    tableAudio.playMorningGong();
    this.speakClip(
      'ins_word_guessed',
      `insider_guessed_${guesserName}`,
      guesserName ? `ผู้ที่ทายคำถูกคือคุณ ${guesserName}` : undefined,
      true
    );
  }

  public speakInsiderGeneralVote() {
    tableAudio.playHourChime(5);
    this.speakClip('ins_general_vote', 'insider_general_vote', undefined, true);
  }

  public speakInsiderTimeoutLoss() {
    tableAudio.playDramaticReveal(false);
    this.speakClip('ins_timeout_loss', 'insider_timeout_loss', undefined, true);
  }

  public testInsiderVoice() {
    this.unlockFromUserGesture();
    tableAudio.playHourChime(4);
    this.speakClip('ins_test', `test_insider_voice_${Date.now()}`, undefined, true);
  }

  // ==========================================================================
  // 4. Avalon (ศึกอัศวินโต๊ะกลม) Scripted Moments
  // ==========================================================================

  public speakAvalonRoleDeal() {
    tableAudio.playWakeChime(2);
    this.speakClip('av_role_deal', `avalon_role_deal_${Date.now()}`, undefined, true);
  }

  public speakAvalonTabletopNightScript() {
    this.unlockFromUserGesture();
    tableAudio.playSleepChime();
    this.speakClip('av_night_script', `avalon_night_script_${Date.now()}`, undefined, true);
  }

  public speakAvalonTeamSelection(
    questNumber: number,
    leaderName: string,
    teamSize: number
  ) {
    tableAudio.playWakeChime(questNumber);
    this.speakClip(
      'av_team_select',
      `avalon_team_select_${questNumber}_${leaderName}`,
      `ภารกิจที่ ${questNumber} หัวหน้าทีมคือคุณ ${leaderName} เลือกอัศวิน ${teamSize} คน`
    );
  }

  public speakAvalonTeamVote(questNumber: number) {
    tableAudio.playHourChime(3);
    this.speakClip('av_team_vote', `avalon_team_vote_${questNumber}_${Date.now()}`);
  }

  public speakAvalonQuestVote(questNumber: number) {
    tableAudio.playMorningGong();
    this.speakClip('av_quest_vote', `avalon_quest_vote_${questNumber}`);
  }

  public speakAvalonQuestResult(
    questNumber: number,
    passed: boolean,
    failCount: number
  ) {
    if (passed) {
      tableAudio.playWakeChime(5);
      this.speakClip(
        'av_quest_pass',
        `avalon_quest_res_${questNumber}_pass`,
        `ภารกิจที่ ${questNumber} สำเร็จ`
      );
    } else {
      tableAudio.playSleepChime();
      this.speakClip(
        'av_quest_fail',
        `avalon_quest_res_${questNumber}_fail`,
        `พบใบล้มเหลว ${failCount} ใบ`
      );
    }
  }

  public speakAvalonAssassination() {
    tableAudio.playSleepChime();
    this.speakClip('av_assassination', 'avalon_assassination', undefined, true);
  }

  public speakAvalonGameOver(winnerTeam: string, assassinated?: boolean) {
    tableAudio.playDramaticReveal(winnerTeam === 'good');
    if (winnerTeam === 'good') {
      this.speakClip('av_gameover_good', 'avalon_gameover_good', undefined, true);
    } else if (assassinated) {
      this.speakClip(
        'av_gameover_evil_assassin',
        'avalon_gameover_evil_assassin',
        undefined,
        true
      );
    } else {
      this.speakClip('av_gameover_evil_quests', 'avalon_gameover_evil', undefined, true);
    }
  }

  public testAvalonVoice() {
    this.unlockFromUserGesture();
    tableAudio.playWakeChime(3);
    this.speakClip('av_test', `test_avalon_voice_${Date.now()}`, undefined, true);
  }

  // ==========================================================================
  // 5. Undercover (สายลับสลับคำ) Scripted Moments
  // ==========================================================================

  public speakUndercoverDeal(categoryLabel: string) {
    tableAudio.playWakeChime(2);
    this.speakClip(
      'uc_deal',
      `uc_deal_${categoryLabel}_${Date.now()}`,
      categoryLabel ? `หมวดหมู่ ${categoryLabel}` : undefined,
      true
    );
  }

  public speakUndercoverSpeakerTurn(round: number, speakerName: string) {
    tableAudio.playWakeChime((round % 6) + 1);
    this.speakClip(
      'uc_speaker_turn',
      `uc_turn_r${round}_${speakerName}`,
      `รอบที่ ${round} เชิญคุณ ${speakerName}`,
      true
    );
  }

  public speakUndercoverVotePhase(round: number) {
    tableAudio.playMorningGong();
    this.speakClip('uc_vote_phase', `uc_vote_r${round}`, undefined, true);
  }

  public speakUndercoverRoundVerdict(
    eliminatedName: string,
    roleLabel: string,
    nextRound: number
  ) {
    tableAudio.playSleepChime();
    this.speakClip(
      'uc_round_verdict',
      `uc_verdict_r${nextRound}_${eliminatedName}`,
      `ผู้ที่ถูกคัดออกคือคุณ ${eliminatedName} ตัวตนคือ ${roleLabel}`,
      true
    );
  }

  public speakUndercoverMrWhiteChance(playerName: string) {
    tableAudio.playHourChime(5);
    this.speakClip(
      'uc_mrwhite_chance',
      `uc_mrwhite_guess_${playerName}`,
      playerName ? `คุณ ${playerName} คือมิสเตอร์ไวท์` : undefined,
      true
    );
  }

  public speakUndercoverGameOver(
    winnerTeam: string,
    civWord: string,
    spyWord: string
  ) {
    const clipId =
      winnerTeam === 'civilians'
        ? 'uc_gameover_civilians'
        : winnerTeam === 'mr_white'
        ? 'uc_gameover_mrwhite'
        : 'uc_gameover_spy';
    this.speakClip(
      clipId,
      `uc_gameover_${winnerTeam}_${civWord}`,
      `คำของพลเมืองคือ ${civWord} และคำของสายลับคือ ${spyWord}`,
      true
    );
  }

  public testUndercoverVoice() {
    this.unlockFromUserGesture();
    tableAudio.playWakeChime(3);
    this.speakClip('uc_test', `test_uc_voice_${Date.now()}`, undefined, true);
  }

  // ==========================================================================
  // 6. Detective Club (ชมรมนักสืบ) Scripted Moments
  // ==========================================================================

  public speakDetectiveWordEntry(
    activePlayerName: string,
    roundNumber: number = 1,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playWakeChime(2);
    this.speakClip(
      'dc_word_entry',
      dedupeKeyOverride || `dc_word_entry_r${roundNumber}_${activePlayerName}`,
      activePlayerName ? `ผู้ตั้งโจทย์รอบนี้คือคุณ ${activePlayerName}` : undefined,
      true
    );
  }

  public speakDetectiveCardRound(
    cardRound: number,
    currentTurnPlayerName: string,
    roundNumber: number = 1,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playWakeChime(cardRound === 1 ? 3 : 4);
    const clipId = cardRound === 1 ? 'dc_card_round_1' : 'dc_card_round_2';
    this.speakClip(
      clipId,
      dedupeKeyOverride ||
        `dc_card_round_r${roundNumber}_c${cardRound}_${currentTurnPlayerName}`,
      currentTurnPlayerName ? `เริ่มที่คุณ ${currentTurnPlayerName}` : undefined,
      true
    );
  }

  public speakDetectivePlayerCardTurn(
    cardRound: number,
    playerName: string,
    roundNumber: number = 1,
    interrupt: boolean = false,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playHourChime(cardRound === 1 ? 2 : 3);
    this.speakClip(
      'dc_player_card_turn',
      dedupeKeyOverride ||
        `dc_player_card_r${roundNumber}_c${cardRound}_${playerName}`,
      playerName ? `เชิญคุณ ${playerName} วางไพ่ใบที่ ${cardRound}` : undefined,
      interrupt
    );
  }

  public speakDetectiveDiscussion(
    secretWord: string,
    activePlayerName: string,
    roundNumber: number = 1,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playMorningGong();
    this.speakClip(
      'dc_discussion',
      dedupeKeyOverride || `dc_discussion_r${roundNumber}_${secretWord}`,
      `คำศัพท์ลับคือ ${secretWord} เชิญคุณ ${activePlayerName}`,
      true
    );
  }

  public speakDetectiveSpeakerTurn(
    speakerName: string,
    roundNumber: number = 1,
    speakerIndex: number = 0,
    interrupt: boolean = false,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playHourChime(3);
    this.speakClip(
      'dc_speaker_turn',
      dedupeKeyOverride ||
        `dc_speaker_r${roundNumber}_s${speakerIndex}_${speakerName}`,
      speakerName ? `เชิญคุณ ${speakerName}` : undefined,
      interrupt
    );
  }

  public speakDetectiveTimeUp(
    roundNumber: number = 1,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playMorningGong();
    this.speak(
      'หมดเวลาอธิบายไพ่แล้วครับ เชิญโฮสต์กดเปิดโหวตจับผิดได้เลย',
      dedupeKeyOverride || `dc_timeup_r${roundNumber}`,
      0.98,
      1.0,
      true
    );
  }

  public speakDetectiveVoting(
    roundNumber: number = 1,
    dedupeKeyOverride?: string
  ) {
    tableAudio.playHourChime(5);
    this.speakClip(
      'dc_voting',
      dedupeKeyOverride || `dc_voting_r${roundNumber}`,
      undefined,
      true
    );
  }

  public speakDetectiveScoring(
    caught: boolean,
    conspiratorName: string,
    roundNumber: number = 1,
    dedupeKeyOverride?: string
  ) {
    const clipId = caught ? 'dc_scoring_caught' : 'dc_scoring_escaped';
    this.speakClip(
      clipId,
      dedupeKeyOverride ||
        `dc_scoring_r${roundNumber}_${caught ? 'caught' : 'escaped'}_${conspiratorName}`,
      conspiratorName ? `ผู้สมรู้ร่วมคิดคือคุณ ${conspiratorName}` : undefined,
      true
    );
  }

  public testDetectiveVoice() {
    this.unlockFromUserGesture();
    tableAudio.playWakeChime(4);
    this.speakClip('dc_test', `test_dc_voice_${Date.now()}`, undefined, true);
  }
}

export const thaiGameMaster = new ThaiGameMasterTTS();
