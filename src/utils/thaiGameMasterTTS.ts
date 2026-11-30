// Thai Game Master Hybrid AI Voice & Dynamic Callout Orchestrator for In-Person Tabletop Mode
import { tableAudio } from './tableAudio';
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

class ThaiGameMasterTTS {
  private enabled: boolean = true;
  private volume: number = 1.0;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private unlockedByGesture: boolean = false;
  private isSpeakingNow: boolean = false;
  private status: TtsAudioStatus = 'needs_unlock';
  private lastSpokenKey: string = '';
  private statusListeners = new Set<(snapshot: TtsStatusSnapshot) => void>();
  private speechQueue: QueueSegment[] = [];
  private isProcessingQueue: boolean = false;
  private watchdogTimerId: number | null = null;
  private keepAliveTimerId: number | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private sharedAudioEl: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('speechSynthesis' in window) {
        this.initVoice();
        window.speechSynthesis.onvoiceschanged = () => {
          this.initVoice();
        };
      }
      this.refreshStatus();
    }
  }

  private getOrCreateSharedAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return null;
    }
    if (!this.sharedAudioEl) {
      this.sharedAudioEl = new Audio();
      this.sharedAudioEl.preload = 'auto';
    }
    return this.sharedAudioEl;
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
    // Because primary GM narration uses pre-generated AI .wav clips,
    // audio works on all modern browsers once unlocked by a user gesture.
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
    if (!val) {
      this.cancel();
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.activeAudioEl) {
      this.activeAudioEl.volume = this.volume;
    }
  }

  /**
   * Unlocks Web Audio, persistent HTML5 Audio element (for iOS/iPadOS Safari async playback),
   * and Web Speech API within a direct user gesture (click/tap).
   */
  public unlockFromUserGesture(): TtsStatusSnapshot {
    tableAudio.unlockAudio();

    const wasUnlocked = this.unlockedByGesture;
    this.unlockedByGesture = true;
    this.initVoice();

    // Unlock persistent HTMLAudioElement on first user gesture so subsequent async Firestore phase transitions can play freely on iPad/iOS
    const sharedAudio = this.getOrCreateSharedAudioElement();
    if (
      sharedAudio &&
      !wasUnlocked &&
      !this.isProcessingQueue &&
      this.speechQueue.length === 0
    ) {
      try {
        sharedAudio.src =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        sharedAudio.volume = 0.01;
        const p = sharedAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (!this.isProcessingQueue) {
              sharedAudio.pause();
              sharedAudio.currentTime = 0;
              sharedAudio.volume = this.volume;
            }
          }).catch(() => {
            // Ignore silent prime rejection
          });
        }
      } catch {
        // Ignore silent prime error
      }
    }

    if (this.isSpeechSynthesisSupported()) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        if (
          !wasUnlocked &&
          !window.speechSynthesis.speaking &&
          !this.isProcessingQueue &&
          this.speechQueue.length === 0
        ) {
          const silentPrime = new SpeechSynthesisUtterance(' ');
          silentPrime.lang = 'th-TH';
          silentPrime.volume = 0;
          silentPrime.rate = 2;
          if (this.selectedVoice) {
            silentPrime.voice = this.selectedVoice;
          }
          window.speechSynthesis.speak(silentPrime);
        }
      } catch {
        // Ignore prime errors
      }
    }

    this.refreshStatus();
    return this.getStatusSnapshot();
  }

  private clearActiveTimers() {
    if (this.watchdogTimerId !== null) {
      window.clearTimeout(this.watchdogTimerId);
      this.watchdogTimerId = null;
    }
    if (this.keepAliveTimerId !== null) {
      window.clearInterval(this.keepAliveTimerId);
      this.keepAliveTimerId = null;
    }
  }

  public cancel() {
    this.speechQueue = [];
    this.isProcessingQueue = false;
    this.isSpeakingNow = false;
    this.lastSpokenKey = '';
    this.clearActiveTimers();

    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.onplay = null;
        this.activeAudioEl.onended = null;
        this.activeAudioEl.onerror = null;
        this.activeAudioEl.pause();
        this.activeAudioEl.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      this.activeAudioEl = null;
    }

    if (this.isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    this.emitStatus();
  }

  /**
   * Enqueues a pre-generated AI voice clip (by clipId) followed by an optional
   * dynamic player name / secret word callout spoken via device TTS.
   */
  public speakClip(
    clipId: string,
    dedupeKey?: string,
    dynamicCalloutText?: string,
    interrupt: boolean = false
  ) {
    if (!this.enabled) return;
    const effectiveKey = dedupeKey || clipId;
    if (!interrupt && effectiveKey && this.lastSpokenKey === effectiveKey) {
      return;
    }

    if (interrupt) {
      this.cancel();
    }

    if (effectiveKey) {
      this.lastSpokenKey = effectiveKey;
    }

    const clipDef = GM_VOICE_BY_CLIP_ID[clipId];
    this.speechQueue.push({
      kind: 'ai_clip',
      clipId,
      text: clipDef?.text || '',
      rate: 0.95,
      pitch: 1.0,
    });

    if (dynamicCalloutText && dynamicCalloutText.trim()) {
      this.speechQueue.push({
        kind: 'tts_text',
        text: dynamicCalloutText.trim(),
        rate: 0.96,
        pitch: 1.0,
      });
    }

    if (!this.isProcessingQueue) {
      this.processNextInQueue();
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
    if (!interrupt && dedupeKey && this.lastSpokenKey === dedupeKey) return;

    const matchedClip = GM_VOICE_BY_EXACT_TEXT[text.trim()];
    if (matchedClip) {
      this.speakClip(matchedClip.clipId, dedupeKey, undefined, interrupt);
      return;
    }

    if (interrupt) {
      this.cancel();
    }

    if (dedupeKey) {
      this.lastSpokenKey = dedupeKey;
    }

    this.speechQueue.push({
      kind: 'tts_text',
      text: text.trim(),
      rate,
      pitch,
    });

    if (!this.isProcessingQueue) {
      this.processNextInQueue();
    }
  }

  private processNextInQueue() {
    this.clearActiveTimers();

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

    let settled = false;
    const finishAndContinue = (delayMs: number = 120) => {
      if (settled) return;
      settled = true;
      this.clearActiveTimers();
      this.activeAudioEl = null;
      this.isSpeakingNow = false;
      this.emitStatus();
      window.setTimeout(() => {
        this.processNextInQueue();
      }, delayMs);
    };

    if (item.kind === 'ai_clip' && item.clipId) {
      this.playAiClipSegment(item.clipId, item.text, finishAndContinue);
    } else {
      this.playTtsSegment(item, finishAndContinue);
    }
  }

  private playAiClipSegment(
    clipId: string,
    fallbackText: string,
    finishAndContinue: (delayMs?: number) => void
  ) {
    const audio = this.getOrCreateSharedAudioElement();
    if (!audio) {
      finishAndContinue(50);
      return;
    }

    const staticUrl = getGmVoiceAudioUrl(clipId);
    const apiFallbackUrl = `/api/tts/gm/${clipId}`;
    let triedApiFallback = false;

    try {
      audio.pause();
    } catch {
      // Ignore pause error
    }
    audio.src = staticUrl;
    audio.volume = this.volume;
    this.activeAudioEl = audio;

    // Watchdog in case network or audio decoding hangs
    this.watchdogTimerId = window.setTimeout(() => {
      try {
        audio.pause();
      } catch {
        // Ignore pause error
      }
      finishAndContinue(60);
    }, 22000);

    audio.onplay = () => {
      this.unlockedByGesture = true;
      this.isSpeakingNow = true;
      this.refreshStatus();
    };

    audio.onended = () => {
      finishAndContinue(100);
    };

    audio.onerror = () => {
      if (!triedApiFallback) {
        triedApiFallback = true;
        audio.src = apiFallbackUrl;
        audio.play().catch((err) => {
          this.handleAudioPlayReject(err, fallbackText, finishAndContinue);
        });
        return;
      }
      // If both static .wav and API fallback failed, fall back to browser TTS
      if (fallbackText) {
        this.playTtsSegment(
          { kind: 'tts_text', text: fallbackText, rate: 0.95, pitch: 1.0 },
          finishAndContinue
        );
      } else {
        finishAndContinue(60);
      }
    };

    audio.play().catch((err) => {
      const errName = err instanceof Error ? err.name : String(err);
      if (errName === 'NotAllowedError') {
        this.unlockedByGesture = false;
        this.status = 'needs_unlock';
        this.emitStatus();
        finishAndContinue(60);
        return;
      }
      if (!triedApiFallback) {
        triedApiFallback = true;
        audio.src = apiFallbackUrl;
        audio.play().catch((err2) => {
          this.handleAudioPlayReject(err2, fallbackText, finishAndContinue);
        });
      } else {
        this.handleAudioPlayReject(err, fallbackText, finishAndContinue);
      }
    });
  }

  private handleAudioPlayReject(
    err: unknown,
    fallbackText: string,
    finishAndContinue: (delayMs?: number) => void
  ) {
    const errName = err instanceof Error ? err.name : String(err);
    if (errName === 'NotAllowedError') {
      this.unlockedByGesture = false;
      this.status = 'needs_unlock';
      this.emitStatus();
      finishAndContinue(60);
      return;
    }
    if (fallbackText && this.isSpeechSynthesisSupported()) {
      this.playTtsSegment(
        { kind: 'tts_text', text: fallbackText, rate: 0.95, pitch: 1.0 },
        finishAndContinue
      );
    } else {
      finishAndContinue(60);
    }
  }

  private playTtsSegment(
    item: QueueSegment,
    finishAndContinue: (delayMs?: number) => void
  ) {
    if (!item.text.trim()) {
      finishAndContinue(50);
      return;
    }

    if (!this.selectedVoice) {
      this.initVoice();
    }

    // If the device has no native Thai speechSynthesis voice (common on iPad/iOS/Android),
    // play the dynamic callout via /api/tts/speak on our unlocked HTMLAudioElement
    if (!this.selectedVoice || !this.isSpeechSynthesisSupported()) {
      const audio = this.getOrCreateSharedAudioElement();
      if (audio) {
        try {
          audio.pause();
        } catch {
          // Ignore pause error
        }
        audio.src = `/api/tts/speak?text=${encodeURIComponent(item.text.trim())}`;
        audio.volume = this.volume;
        this.activeAudioEl = audio;
        this.watchdogTimerId = window.setTimeout(() => {
          try {
            audio.pause();
          } catch {
            // Ignore pause error
          }
          finishAndContinue(60);
        }, 12000);
        audio.onplay = () => {
          this.unlockedByGesture = true;
          this.isSpeakingNow = true;
          this.refreshStatus();
        };
        audio.onended = () => finishAndContinue(100);
        audio.onerror = () => finishAndContinue(60);
        audio.play().catch(() => finishAndContinue(60));
        return;
      }
      finishAndContinue(50);
      return;
    }

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = 'th-TH';
      utterance.rate = item.rate;
      utterance.pitch = item.pitch;
      utterance.volume = this.volume;

      if (this.selectedVoice) {
        utterance.voice = this.selectedVoice;
      }

      utterance.onstart = () => {
        this.unlockedByGesture = true;
        this.isSpeakingNow = true;
        this.refreshStatus();
      };

      utterance.onend = () => {
        finishAndContinue(100);
      };

      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        const errCode = event?.error || '';
        if (errCode === 'not-allowed' || errCode === 'audio-busy') {
          this.unlockedByGesture = false;
          this.status = 'needs_unlock';
          this.emitStatus();
        }
        finishAndContinue(50);
      };

      const watchdogMs = Math.max(4000, Math.min(18000, item.text.length * 170));
      this.watchdogTimerId = window.setTimeout(() => {
        try {
          if (window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
          }
        } catch {
          // Ignore timeout cancel errors
        }
        finishAndContinue(50);
      }, watchdogMs);

      const isIosDevice =
        typeof navigator !== 'undefined' &&
        /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (!isIosDevice) {
        this.keepAliveTimerId = window.setInterval(() => {
          try {
            if (
              window.speechSynthesis.speaking &&
              !window.speechSynthesis.paused
            ) {
              window.speechSynthesis.pause();
              window.speechSynthesis.resume();
            }
          } catch {
            // Ignore keep-alive errors
          }
        }, 10000);
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      finishAndContinue(50);
    }
  }

  // ==========================================================================
  // 1. Dying Message (เบาะแสมรณะ) Scripted Moments
  // ==========================================================================

  public speakDyingMessagePhase(
    clipId: string,
    dedupeKey: string,
    dynamicCalloutText?: string,
    interrupt: boolean = false
  ) {
    this.speakClip(clipId, dedupeKey, dynamicCalloutText, interrupt);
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
    this.speakClip('ct_night_begins', 'night_begins');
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
    this.speakClip('ct_morning_wake', 'morning_wake');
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
    this.speakClip('ins_master_check', 'insider_master_word_check');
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
    this.speakClip('ins_quiz_start', 'insider_quiz_start');
  }

  public speakInsiderWordGuessed(guesserName: string) {
    tableAudio.playMorningGong();
    this.speakClip(
      'ins_word_guessed',
      `insider_guessed_${guesserName}`,
      guesserName ? `ผู้ที่ทายคำถูกคือคุณ ${guesserName}` : undefined
    );
  }

  public speakInsiderGeneralVote() {
    tableAudio.playHourChime(5);
    this.speakClip('ins_general_vote', 'insider_general_vote');
  }

  public speakInsiderTimeoutLoss() {
    tableAudio.playDramaticReveal(false);
    this.speakClip('ins_timeout_loss', 'insider_timeout_loss');
  }

  public testInsiderVoice() {
    this.unlockFromUserGesture();
    tableAudio.playHourChime(4);
    this.speakClip(
      'ins_test',
      `test_insider_voice_${Date.now()}`,
      undefined,
      true
    );
  }

  // ==========================================================================
  // 4. Avalon (ศึกอัศวินโต๊ะกลม) Scripted Moments
  // ==========================================================================

  public speakAvalonRoleDeal() {
    tableAudio.playWakeChime(2);
    this.speakClip('av_role_deal', `avalon_role_deal_${Date.now()}`);
  }

  public speakAvalonTabletopNightScript() {
    this.unlockFromUserGesture();
    tableAudio.playSleepChime();
    this.speakClip(
      'av_night_script',
      `avalon_night_script_${Date.now()}`,
      undefined,
      true
    );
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
    this.speakClip(
      'av_team_vote',
      `avalon_team_vote_${questNumber}_${Date.now()}`
    );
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
    this.speakClip('av_assassination', 'avalon_assassination');
  }

  public speakAvalonGameOver(winnerTeam: string, assassinated?: boolean) {
    tableAudio.playDramaticReveal(winnerTeam === 'good');
    if (winnerTeam === 'good') {
      this.speakClip('av_gameover_good', 'avalon_gameover_good');
    } else if (assassinated) {
      this.speakClip(
        'av_gameover_evil_assassin',
        'avalon_gameover_evil_assassin'
      );
    } else {
      this.speakClip('av_gameover_evil_quests', 'avalon_gameover_evil');
    }
  }

  public testAvalonVoice() {
    this.unlockFromUserGesture();
    tableAudio.playWakeChime(3);
    this.speakClip(
      'av_test',
      `test_avalon_voice_${Date.now()}`,
      undefined,
      true
    );
  }

  // ==========================================================================
  // 5. Undercover (สายลับสลับคำ) Scripted Moments
  // ==========================================================================

  public speakUndercoverDeal(categoryLabel: string) {
    tableAudio.playWakeChime(2);
    this.speakClip(
      'uc_deal',
      `uc_deal_${categoryLabel}`,
      categoryLabel ? `หมวดหมู่ ${categoryLabel}` : undefined
    );
  }

  public speakUndercoverSpeakerTurn(round: number, speakerName: string) {
    tableAudio.playWakeChime((round % 6) + 1);
    this.speakClip(
      'uc_speaker_turn',
      `uc_turn_r${round}_${speakerName}`,
      `รอบที่ ${round} เชิญคุณ ${speakerName}`
    );
  }

  public speakUndercoverVotePhase(round: number) {
    tableAudio.playMorningGong();
    this.speakClip('uc_vote_phase', `uc_vote_r${round}`);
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
      `ผู้ที่ถูกคัดออกคือคุณ ${eliminatedName} ตัวตนคือ ${roleLabel}`
    );
  }

  public speakUndercoverMrWhiteChance(playerName: string) {
    tableAudio.playHourChime(5);
    this.speakClip(
      'uc_mrwhite_chance',
      `uc_mrwhite_guess_${playerName}`,
      playerName ? `คุณ ${playerName} คือมิสเตอร์ไวท์` : undefined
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
      `คำของพลเมืองคือ ${civWord} และคำของสายลับคือ ${spyWord}`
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

  public speakDetectiveWordEntry(activePlayerName: string, roundNumber: number = 1) {
    tableAudio.playWakeChime(2);
    this.speakClip(
      'dc_word_entry',
      `dc_word_entry_r${roundNumber}_${activePlayerName}`,
      activePlayerName ? `ผู้ตั้งโจทย์รอบนี้คือคุณ ${activePlayerName}` : undefined
    );
  }

  public speakDetectiveCardRound(
    cardRound: number,
    currentTurnPlayerName: string,
    roundNumber: number = 1
  ) {
    tableAudio.playWakeChime(cardRound === 1 ? 3 : 4);
    const clipId = cardRound === 1 ? 'dc_card_round_1' : 'dc_card_round_2';
    this.speakClip(
      clipId,
      `dc_card_round_r${roundNumber}_c${cardRound}_${currentTurnPlayerName}`,
      currentTurnPlayerName ? `เริ่มที่คุณ ${currentTurnPlayerName}` : undefined
    );
  }

  public speakDetectivePlayerCardTurn(
    cardRound: number,
    playerName: string,
    roundNumber: number = 1
  ) {
    tableAudio.playHourChime(cardRound === 1 ? 2 : 3);
    this.speakClip(
      'dc_player_card_turn',
      `dc_player_card_r${roundNumber}_c${cardRound}_${playerName}`,
      playerName ? `เชิญคุณ ${playerName} วางไพ่ใบที่ ${cardRound}` : undefined
    );
  }

  public speakDetectiveDiscussion(
    secretWord: string,
    activePlayerName: string,
    roundNumber: number = 1
  ) {
    tableAudio.playMorningGong();
    this.speakClip(
      'dc_discussion',
      `dc_discussion_r${roundNumber}_${secretWord}`,
      `คำศัพท์ลับคือ ${secretWord} เชิญคุณ ${activePlayerName}`
    );
  }

  public speakDetectiveSpeakerTurn(
    speakerName: string,
    roundNumber: number = 1,
    speakerIndex: number = 0
  ) {
    tableAudio.playHourChime(3);
    this.speakClip(
      'dc_speaker_turn',
      `dc_speaker_r${roundNumber}_s${speakerIndex}_${speakerName}`,
      speakerName ? `เชิญคุณ ${speakerName}` : undefined
    );
  }

  public speakDetectiveTimeUp(roundNumber: number = 1) {
    tableAudio.playMorningGong();
    this.speak(
      'หมดเวลาอธิบายไพ่แล้วครับ เชิญโฮสต์กดเปิดโหวตจับผิดได้เลย',
      `dc_timeup_r${roundNumber}`,
      0.98,
      1.0
    );
  }

  public speakDetectiveVoting(roundNumber: number = 1) {
    tableAudio.playHourChime(5);
    this.speakClip('dc_voting', `dc_voting_r${roundNumber}`);
  }

  public speakDetectiveScoring(
    caught: boolean,
    conspiratorName: string,
    roundNumber: number = 1
  ) {
    const clipId = caught ? 'dc_scoring_caught' : 'dc_scoring_escaped';
    this.speakClip(
      clipId,
      `dc_scoring_r${roundNumber}_${caught ? 'caught' : 'escaped'}_${conspiratorName}`,
      conspiratorName ? `ผู้สมรู้ร่วมคิดคือคุณ ${conspiratorName}` : undefined
    );
  }

  public testDetectiveVoice() {
    this.unlockFromUserGesture();
    tableAudio.playWakeChime(4);
    this.speakClip('dc_test', `test_dc_voice_${Date.now()}`, undefined, true);
  }
}

export const thaiGameMaster = new ThaiGameMasterTTS();
