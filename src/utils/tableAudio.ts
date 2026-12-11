// Synthesized Web Audio API sound effects & shared AudioContext manager for in-person tabletop gaming

type NavigatorWithAudioSession = Navigator & {
  audioSession?: {
    type: string;
  };
};

const SFX_STORAGE_KEY = 'boardgame_tabletop_sfx_enabled';

class TableAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private isPrimed: boolean = false;
  private sfxEnabled: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(SFX_STORAGE_KEY);
        if (saved === 'false') {
          this.sfxEnabled = false;
        }
      } catch {
        // Ignore storage access errors
      }
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SFX_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore storage access errors
      }
    }
  }

  private getAudioContextCtor(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    return (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext ||
      null
    );
  }

  public getSharedContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.isPrimed = false;
    }

    if (!this.ctx) {
      const AudioCtx = this.getAudioContextCtor();
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }

    if (this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Ensures the shared AudioContext is running before scheduling audio.
   * Times out safely if the browser has not yet received a user gesture.
   */
  public async ensureRunning(timeoutMs: number = 350): Promise<AudioContext | null> {
    const ctx = this.getSharedContext();
    if (!ctx) return null;
    if (ctx.state === 'running') return ctx;

    try {
      await Promise.race([
        ctx.resume(),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, timeoutMs);
        }),
      ]);
    } catch {
      // Ignore resume error
    }

    return (ctx.state as AudioContextState) === 'running' ? ctx : null;
  }

  public unlockAudio(): boolean {
    // Enable playback audio session on iOS 17+ Safari so audio still plays cleanly even with Silent switch toggled
    if (typeof navigator !== 'undefined') {
      try {
        const nav = navigator as NavigatorWithAudioSession;
        if (nav.audioSession && nav.audioSession.type !== 'playback') {
          nav.audioSession.type = 'playback';
        }
      } catch {
        // Ignore unsupported audioSession error
      }
    }

    const ctx = this.getSharedContext();
    if (!ctx) return false;
    try {
      if (ctx.state !== 'running') {
        void ctx.resume().catch(() => {});
      }
      if (!this.isPrimed) {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        this.isPrimed = true;
      }
    } catch {
      // Ignore silent prime errors
    }
    return ctx.state === 'running';
  }

  private withActiveContext(fn: (ctx: AudioContext) => void) {
    if (!this.sfxEnabled) return;
    const ctx = this.getSharedContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      fn(ctx);
      return;
    }

    // Resume first so notes aren't scheduled while suspended/interrupted
    ctx
      .resume()
      .then(() => {
        if (this.sfxEnabled && ctx.state === 'running') {
          fn(ctx);
        }
      })
      .catch(() => {});
  }

  private scheduleTone(
    ctx: AudioContext,
    options: {
      type: OscillatorType;
      freqStart: number;
      freqEnd?: number;
      delaySec: number;
      durationSec: number;
      gainStart: number;
    }
  ) {
    try {
      const startAt = ctx.currentTime + Math.max(0, options.delaySec);
      const stopAt = startAt + Math.max(0.02, options.durationSec);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = options.type;
      osc.frequency.setValueAtTime(options.freqStart, startAt);
      if (options.freqEnd !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(1, options.freqEnd),
          stopAt
        );
      }

      gain.gain.setValueAtTime(Math.max(0.001, options.gainStart), startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, stopAt);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };

      osc.start(startAt);
      osc.stop(stopAt + 0.01);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  // Play custom pure tone (reusable across games like Avalon without creating extra AudioContexts)
  public playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    delaySec: number = 0,
    gainStart: number = 0.12
  ) {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type,
        freqStart: freq,
        delaySec,
        durationSec,
        gainStart,
      });
    });
  }

  // Play dice roll rattle sound
  public playDiceRoll() {
    this.withActiveContext((ctx) => {
      for (let i = 0; i < 4; i++) {
        this.scheduleTone(ctx, {
          type: 'triangle',
          freqStart: 220 + Math.random() * 280,
          delaySec: i * 0.06,
          durationSec: 0.08,
          gainStart: 0.12,
        });
      }
    });
  }

  // Play night hour transition chime (wake up call - bright crystal bell C5 -> G5)
  public playWakeChime(hour: number = 1) {
    this.withActiveContext((ctx) => {
      const baseFreq = 523.25 + (hour - 1) * 20; // C5 base with subtle hour pitch
      const notes = [baseFreq, baseFreq * 1.5]; // Perfect 5th chime (C -> G)
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'sine',
          freqStart: freq,
          delaySec: idx * 0.16,
          durationSec: 1.1,
          gainStart: 0.22,
        });
      });
    });
  }

  // Alias for backward compatibility
  public playHourChime(hour: number) {
    this.playWakeChime(hour);
  }

  // Play night hour bedtime chime (gentle descending lullaby gong: G4 -> E4 -> C4)
  public playSleepChime() {
    this.withActiveContext((ctx) => {
      const notes = [392.0, 329.63, 261.63]; // G4 -> E4 -> C4
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'triangle',
          freqStart: freq,
          delaySec: idx * 0.18,
          durationSec: 1.4,
          gainStart: 0.2,
        });
      });
    });
  }

  // Play morning wake up fanfare
  public playMorningGong() {
    this.withActiveContext((ctx) => {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'sine',
          freqStart: freq,
          delaySec: idx * 0.12,
          durationSec: 0.6,
          gainStart: 0.15,
        });
      });
    });
  }

  // Play dramatic vote reveal chord
  public playDramaticReveal(victory: boolean) {
    this.withActiveContext((ctx) => {
      const chords = victory
        ? [587.33, 739.99, 880, 1174.66] // D major triumph
        : [311.13, 370.0, 440.0, 587.33]; // mysterious tense chord

      chords.forEach((freq) => {
        this.scheduleTone(ctx, {
          type: victory ? 'triangle' : 'sawtooth',
          freqStart: freq,
          delaySec: 0,
          durationSec: 1.5,
          gainStart: 0.1,
        });
      });
    });
  }

  // Play crisp tactile card flip sound for card inspect and evidence tagging
  public playCardFlip() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 380,
        freqEnd: 180,
        delaySec: 0,
        durationSec: 0.06,
        gainStart: 0.12,
      });
    });
  }

  // Play suspenseful rising heartbeat/drum pulse when drawing a card into the spotlight
  public playSuspensePulse() {
    this.withActiveContext((ctx) => {
      const beats = [0, 0.14, 0.38, 0.52];
      beats.forEach((delaySec, idx) => {
        this.scheduleTone(ctx, {
          type: 'sine',
          freqStart: idx % 2 === 0 ? 95 : 135,
          freqEnd: 48,
          delaySec,
          durationSec: 0.14,
          gainStart: 0.24,
        });
      });
    });
  }

  // Play magical card reveal fanfare (sparkling arpeggio)
  public playCardRevealFanfare(isRoyal: boolean = false) {
    this.withActiveContext((ctx) => {
      const notes = isRoyal
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51] // C5 E5 G5 C6 E6
        : [440, 554.37, 659.25, 880]; // A4 C#5 E5 A5
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: isRoyal ? 'triangle' : 'sine',
          freqStart: freq,
          delaySec: idx * 0.07,
          durationSec: 0.55,
          gainStart: 0.16,
        });
      });
    });
  }

  // Saboteur 2 SFX: Pickaxe dig / place tunnel tile
  public playMineDig() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 560,
        freqEnd: 240,
        delaySec: 0,
        durationSec: 0.08,
        gainStart: 0.16,
      });
      this.scheduleTone(ctx, {
        type: 'sine',
        freqStart: 190,
        freqEnd: 85,
        delaySec: 0.05,
        durationSec: 0.11,
        gainStart: 0.18,
      });
    });
  }

  // Saboteur 2 SFX: Rockfall cave-in rumble
  public playRockfall() {
    this.withActiveContext((ctx) => {
      const rumbleFreqs = [130, 95, 115, 75, 62];
      rumbleFreqs.forEach((f, idx) => {
        this.scheduleTone(ctx, {
          type: 'sawtooth',
          freqStart: f,
          freqEnd: Math.max(32, f * 0.45),
          delaySec: idx * 0.065,
          durationSec: 0.22,
          gainStart: 0.14,
        });
      });
    });
  }

  // Saboteur 2 SFX: Tool shatter / sabotage crack
  public playToolBreak() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sawtooth',
        freqStart: 620,
        freqEnd: 140,
        delaySec: 0,
        durationSec: 0.18,
        gainStart: 0.15,
      });
      this.scheduleTone(ctx, {
        type: 'square',
        freqStart: 280,
        freqEnd: 90,
        delaySec: 0.09,
        durationSec: 0.22,
        gainStart: 0.12,
      });
    });
  }

  // Saboteur 2 SFX: Tool repair anvil clink
  public playToolRepair() {
    this.withActiveContext((ctx) => {
      [660, 880, 1174.66].forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'triangle',
          freqStart: freq,
          delaySec: idx * 0.07,
          durationSec: 0.24,
          gainStart: 0.15,
        });
      });
    });
  }

  // Saboteur 2 SFX: Jail cage iron lock clang
  public playJailLock() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'square',
        freqStart: 210,
        freqEnd: 120,
        delaySec: 0,
        durationSec: 0.16,
        gainStart: 0.16,
      });
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 420,
        freqEnd: 165,
        delaySec: 0.12,
        durationSec: 0.28,
        gainStart: 0.14,
      });
    });
  }

  // Saboteur 2 SFX: Gold treasure fanfare
  public playGoldFoundFanfare() {
    this.withActiveContext((ctx) => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'triangle',
          freqStart: freq,
          delaySec: idx * 0.075,
          durationSec: 0.55,
          gainStart: 0.17,
        });
      });
    });
  }

  // Saboteur 2 SFX: Subtle personal turn chime on next player's mobile phone
  public playSaboteurTurnChime() {
    this.withActiveContext((ctx) => {
      const notes = [783.99, 1046.5]; // G5 -> C6 soft bell ping
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'sine',
          freqStart: freq,
          delaySec: idx * 0.11,
          durationSec: 0.42,
          gainStart: 0.11,
        });
      });
    });
  }

  // Dead Last SFX: Collusion countdown tick (subtle heist watch tick)
  public playDeadLastTick(urgent: boolean = false) {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: urgent ? 'triangle' : 'sine',
        freqStart: urgent ? 880 : 620,
        freqEnd: urgent ? 440 : 320,
        delaySec: 0,
        durationSec: urgent ? 0.075 : 0.045,
        gainStart: urgent ? 0.16 : 0.08,
      });
    });
  }

  // Dead Last SFX: Dramatic simultaneous vote card slam onto tabletop
  public playDeadLastRevealSlam() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sawtooth',
        freqStart: 145,
        freqEnd: 46,
        delaySec: 0,
        durationSec: 0.24,
        gainStart: 0.22,
      });
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 311.13,
        freqEnd: 293.66,
        delaySec: 0.04,
        durationSec: 0.45,
        gainStart: 0.16,
      });
    });
  }

  // Dead Last SFX: Ambush survival knife-clang & dramatic brass sting
  public playDeadLastAmbush() {
    this.withActiveContext((ctx) => {
      const notes = [293.66, 311.13, 440, 587.33]; // D4 Eb4 A4 D5 noir sting
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'sawtooth',
          freqStart: freq,
          delaySec: idx * 0.05,
          durationSec: 0.42,
          gainStart: 0.14,
        });
      });
    });
  }

  // Dead Last SFX: Player elimination low brass drop
  public playDeadLastEliminate() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sawtooth',
        freqStart: 220,
        freqEnd: 82.41,
        delaySec: 0,
        durationSec: 0.48,
        gainStart: 0.16,
      });
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 146.83,
        freqEnd: 65.41,
        delaySec: 0.12,
        durationSec: 0.55,
        gainStart: 0.18,
      });
    });
  }

  // Dead Last SFX: Gold bar vault clink & reward arpeggio
  public playDeadLastGoldClink() {
    this.withActiveContext((ctx) => {
      const notes = [880, 1174.66, 1396.91, 1760];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          type: 'sine',
          freqStart: freq,
          delaySec: idx * 0.065,
          durationSec: 0.36,
          gainStart: 0.14,
        });
      });
    });
  }

  // Outbreak District SFX: Biohazard Panic Mode Red Alert Siren
  public playOutbreakPanicSiren() {
    this.withActiveContext((ctx) => {
      [0, 0.55].forEach((offset) => {
        this.scheduleTone(ctx, {
          type: 'sawtooth',
          freqStart: 420,
          freqEnd: 780,
          delaySec: offset,
          durationSec: 0.28,
          gainStart: 0.16,
        });
        this.scheduleTone(ctx, {
          type: 'sawtooth',
          freqStart: 780,
          freqEnd: 390,
          delaySec: offset + 0.28,
          durationSec: 0.26,
          gainStart: 0.14,
        });
      });
    });
  }

  // Outbreak District SFX: Zombie Horde Low Detuned Growl
  public playOutbreakZombieGrowl() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sawtooth',
        freqStart: 112,
        freqEnd: 62,
        delaySec: 0,
        durationSec: 0.62,
        gainStart: 0.18,
      });
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 94,
        freqEnd: 48,
        delaySec: 0.08,
        durationSec: 0.58,
        gainStart: 0.2,
      });
    });
  }

  // Outbreak District SFX: Tactical Gunshot Crack
  public playOutbreakGunshot() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sawtooth',
        freqStart: 640,
        freqEnd: 78,
        delaySec: 0,
        durationSec: 0.14,
        gainStart: 0.26,
      });
      this.scheduleTone(ctx, {
        type: 'square',
        freqStart: 220,
        freqEnd: 42,
        delaySec: 0.02,
        durationSec: 0.22,
        gainStart: 0.2,
      });
    });
  }

  // Outbreak District SFX: Gas Station / Lure Bomb Explosion
  public playOutbreakExplosion() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sawtooth',
        freqStart: 150,
        freqEnd: 32,
        delaySec: 0,
        durationSec: 0.72,
        gainStart: 0.28,
      });
      this.scheduleTone(ctx, {
        type: 'triangle',
        freqStart: 95,
        freqEnd: 28,
        delaySec: 0.06,
        durationSec: 0.8,
        gainStart: 0.24,
      });
    });
  }

  // Outbreak District SFX: Radar Countdown Tick
  public playOutbreakTick(urgent: boolean = false) {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: urgent ? 'square' : 'sine',
        freqStart: urgent ? 960 : 720,
        freqEnd: urgent ? 540 : 480,
        delaySec: 0,
        durationSec: urgent ? 0.065 : 0.04,
        gainStart: urgent ? 0.14 : 0.07,
      });
    });
  }

  // Outbreak District SFX: Infection Check Heartbeat Pulse
  public playOutbreakHeartbeat() {
    this.withActiveContext((ctx) => {
      this.scheduleTone(ctx, {
        type: 'sine',
        freqStart: 78,
        freqEnd: 46,
        delaySec: 0,
        durationSec: 0.16,
        gainStart: 0.22,
      });
      this.scheduleTone(ctx, {
        type: 'sine',
        freqStart: 68,
        freqEnd: 42,
        delaySec: 0.22,
        durationSec: 0.2,
        gainStart: 0.18,
      });
    });
  }

  // Trigger silent haptic vibration on mobile devices (e.g. secret wake call)
  public vibrate(pattern: number | number[] = [120, 80, 120]) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibrate errors
      }
    }
  }
}

export const tableAudio = new TableAudioSynthesizer();

