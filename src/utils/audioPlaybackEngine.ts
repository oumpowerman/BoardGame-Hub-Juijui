// Token-guarded Web Audio + HTMLAudio + SpeechSynthesis playback engine.
// Eliminates stale callback races, AudioElement src-swap glitches, SpeechSynthesis GC dropouts,
// and premature watchdog cutoffs across long multi-round tabletop sessions.
import { tableAudio } from './tableAudio';

export interface PlayResult {
  played: boolean;
  needsUnlock?: boolean;
  cancelled?: boolean;
}

export interface PlaybackCallbacks {
  onStart?: () => void;
  onUnlockDetected?: () => void;
  onNeedsUnlock?: () => void;
}

const MAX_DECODED_BUFFER_CACHE = 80;
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

class AudioPlaybackEngine {
  private playbackToken: number = 0;
  private volume: number = 1.0;

  // Web Audio playback state
  private activeSourceNode: AudioBufferSourceNode | null = null;
  private activeGainNode: GainNode | null = null;
  private decodedBufferCache = new Map<string, AudioBuffer>();
  private inflightDecodes = new Map<string, Promise<AudioBuffer | null>>();

  // Dedicated fallback HTMLAudioElement (never touched by silent unlocker)
  private htmlAudioEl: HTMLAudioElement | null = null;
  private htmlAudioPrimed: boolean = false;

  // Retained SpeechSynthesisUtterance reference to prevent Chromium GC mid-speech
  private activeUtterance: SpeechSynthesisUtterance | null = null;

  // Active abort & timer handles
  private activeFetchController: AbortController | null = null;
  private activeWatchdogId: number | null = null;

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.activeGainNode) {
      try {
        this.activeGainNode.gain.value = this.volume;
      } catch {
        // Ignore gain update error
      }
    }
    if (this.htmlAudioEl) {
      this.htmlAudioEl.volume = this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  /**
   * Safely unlocks Web Audio + one-time silent HTMLAudio element on user gesture.
   * Never pauses, mutes, or modifies any currently playing audio.
   */
  public unlockFromGesture(): boolean {
    const webAudioRunning = tableAudio.unlockAudio();

    if (
      !this.htmlAudioPrimed &&
      typeof window !== 'undefined' &&
      typeof Audio !== 'undefined'
    ) {
      this.htmlAudioPrimed = true;
      try {
        // Use a dedicated one-shot silent Audio element so we NEVER clobber htmlAudioEl
        const primer = new Audio(SILENT_WAV_DATA_URI);
        primer.volume = 0.001;
        const p = primer.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            try {
              primer.pause();
            } catch {
              // Ignore
            }
          }).catch(() => {
            // Allow retrying on the next user gesture if priming was rejected
            this.htmlAudioPrimed = false;
          });
        }
      } catch {
        this.htmlAudioPrimed = false;
      }
    }

    return webAudioRunning;
  }

  private clearWatchdog() {
    if (this.activeWatchdogId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeWatchdogId);
      this.activeWatchdogId = null;
    }
  }

  private detachHtmlAudio(audio: HTMLAudioElement) {
    audio.onplay = null;
    audio.onended = null;
    audio.onerror = null;
    audio.onloadedmetadata = null;
  }

  private stopCurrentNodesOnly() {
    this.clearWatchdog();

    if (this.activeFetchController) {
      try {
        this.activeFetchController.abort();
      } catch {
        // Ignore abort error
      }
      this.activeFetchController = null;
    }

    if (this.activeSourceNode) {
      try {
        this.activeSourceNode.onended = null;
        this.activeSourceNode.stop(0);
        this.activeSourceNode.disconnect();
      } catch {
        // Ignore already-stopped source node errors
      }
      this.activeSourceNode = null;
    }

    if (this.activeGainNode) {
      try {
        this.activeGainNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.activeGainNode = null;
    }

    if (this.htmlAudioEl) {
      try {
        this.detachHtmlAudio(this.htmlAudioEl);
        this.htmlAudioEl.pause();
      } catch {
        // Ignore HTMLAudio stop errors
      }
    }

    if (this.activeUtterance) {
      this.activeUtterance.onstart = null;
      this.activeUtterance.onend = null;
      this.activeUtterance.onerror = null;
      this.activeUtterance = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore speechSynthesis cancel errors
        }
      }
    }
  }

  /**
   * Immediately stops any active playback and invalidates all in-flight callbacks.
   */
  public stop() {
    this.playbackToken += 1;
    this.stopCurrentNodesOnly();
  }

  private async fetchAndDecodeAudioBuffer(
    url: string,
    ctx: AudioContext,
    timeoutMs: number
  ): Promise<AudioBuffer | null> {
    const cached = this.decodedBufferCache.get(url);
    if (cached) {
      // Refresh LRU position
      this.decodedBufferCache.delete(url);
      this.decodedBufferCache.set(url, cached);
      return cached;
    }

    const inflight = this.inflightDecodes.get(url);
    if (inflight) {
      return inflight;
    }

    const loadPromise = (async (): Promise<AudioBuffer | null> => {
      const controller = new AbortController();
      this.activeFetchController = controller;
      const fetchTimeout = window.setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(url, {
          signal: controller.signal,
          cache: 'force-cache',
        });
        if (!response.ok) return null;

        const arrayBuf = await response.arrayBuffer();
        if (!arrayBuf || arrayBuf.byteLength < 256) return null;

        // Pass a fresh slice so decodeAudioData never encounters a detached buffer
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (!decoded || decoded.duration <= 0) return null;

        if (this.decodedBufferCache.size >= MAX_DECODED_BUFFER_CACHE) {
          const oldestKey = this.decodedBufferCache.keys().next().value;
          if (oldestKey) this.decodedBufferCache.delete(oldestKey);
        }
        this.decodedBufferCache.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        window.clearTimeout(fetchTimeout);
        if (this.activeFetchController === controller) {
          this.activeFetchController = null;
        }
        this.inflightDecodes.delete(url);
      }
    })();

    this.inflightDecodes.set(url, loadPromise);
    return loadPromise;
  }

  /**
   * Plays a list of candidate audio URLs in order (e.g., static file -> API fallback).
   * Uses the shared Web Audio API first (zero HTMLAudio src-swap glitches, instant LRU cache),
   * and falls back cleanly to a token-guarded HTMLAudioElement if Web Audio is unavailable.
   */
  public async playAudioUrls(
    urls: string[],
    callbacks: PlaybackCallbacks = {},
    fetchTimeoutMs: number = 7000
  ): Promise<PlayResult> {
    const token = ++this.playbackToken;
    this.stopCurrentNodesOnly();

    const ctx = await tableAudio.ensureRunning(350);
    if (token !== this.playbackToken) {
      return { played: false, cancelled: true };
    }

    // Path A: Shared Web Audio API (preferred — immune to HTMLAudio src-swap & Range bugs)
    if (ctx && ctx.state === 'running') {
      for (const url of urls) {
        if (token !== this.playbackToken) {
          return { played: false, cancelled: true };
        }
        const buffer = await this.fetchAndDecodeAudioBuffer(
          url,
          ctx,
          fetchTimeoutMs
        );
        if (token !== this.playbackToken) {
          return { played: false, cancelled: true };
        }
        if (buffer) {
          return this.playDecodedBuffer(ctx, buffer, token, callbacks);
        }
      }
    }

    // Path B: Hardened HTMLAudioElement fallback (e.g., if AudioContext was still suspended or decode failed)
    for (const url of urls) {
      if (token !== this.playbackToken) {
        return { played: false, cancelled: true };
      }
      const res = await this.playViaHtmlAudio(url, token, callbacks);
      if (res.played || res.cancelled || res.needsUnlock) {
        return res;
      }
    }

    return { played: false };
  }

  private playDecodedBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    token: number,
    callbacks: PlaybackCallbacks
  ): Promise<PlayResult> {
    return new Promise<PlayResult>((resolve) => {
      if (token !== this.playbackToken) {
        resolve({ played: false, cancelled: true });
        return;
      }

      let settled = false;
      const done = (result: PlayResult) => {
        if (settled) return;
        settled = true;
        this.clearWatchdog();
        if (token === this.playbackToken) {
          if (this.activeSourceNode) {
            try {
              this.activeSourceNode.onended = null;
              this.activeSourceNode.disconnect();
            } catch {
              // Ignore
            }
            this.activeSourceNode = null;
          }
          if (this.activeGainNode) {
            try {
              this.activeGainNode.disconnect();
            } catch {
              // Ignore
            }
            this.activeGainNode = null;
          }
        }
        resolve(result);
      };

      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = this.volume;

        source.connect(gain);
        gain.connect(ctx.destination);

        this.activeSourceNode = source;
        this.activeGainNode = gain;

        source.onended = () => {
          if (token !== this.playbackToken) {
            done({ played: false, cancelled: true });
            return;
          }
          done({ played: true });
        };

        // Dynamic watchdog matched to actual audio duration (+ 3.5s safety buffer)
        const expectedMs = Math.max(4000, Math.ceil(buffer.duration * 1000) + 3500);
        this.activeWatchdogId = window.setTimeout(() => {
          if (token !== this.playbackToken) return;
          try {
            source.stop(0);
          } catch {
            // Ignore
          }
          done({ played: true });
        }, expectedMs);

        source.start(0);
        callbacks.onUnlockDetected?.();
        callbacks.onStart?.();
      } catch {
        done({ played: false });
      }
    });
  }

  private playViaHtmlAudio(
    url: string,
    token: number,
    callbacks: PlaybackCallbacks
  ): Promise<PlayResult> {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return Promise.resolve({ played: false });
    }

    return new Promise<PlayResult>((resolve) => {
      if (token !== this.playbackToken) {
        resolve({ played: false, cancelled: true });
        return;
      }

      if (!this.htmlAudioEl) {
        this.htmlAudioEl = new Audio();
        this.htmlAudioEl.preload = 'auto';
      }
      const audio = this.htmlAudioEl;

      // Always detach previous handlers BEFORE pausing or changing src!
      this.detachHtmlAudio(audio);
      try {
        audio.pause();
      } catch {
        // Ignore
      }

      let settled = false;
      const done = (result: PlayResult) => {
        if (settled) return;
        settled = true;
        this.clearWatchdog();
        if (token === this.playbackToken) {
          this.detachHtmlAudio(audio);
        }
        resolve(result);
      };

      const setWatchdog = (ms: number) => {
        this.clearWatchdog();
        this.activeWatchdogId = window.setTimeout(() => {
          if (token !== this.playbackToken) return;
          try {
            audio.pause();
          } catch {
            // Ignore
          }
          done({ played: true });
        }, ms);
      };

      setWatchdog(25000);

      audio.onloadedmetadata = () => {
        if (token !== this.playbackToken || settled) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setWatchdog(Math.max(5000, Math.ceil(audio.duration * 1000) + 4000));
        }
      };

      audio.onplay = () => {
        if (token !== this.playbackToken || settled) return;
        callbacks.onUnlockDetected?.();
        callbacks.onStart?.();
      };

      audio.onended = () => {
        if (token !== this.playbackToken) {
          done({ played: false, cancelled: true });
          return;
        }
        done({ played: true });
      };

      audio.onerror = () => {
        if (token !== this.playbackToken) {
          done({ played: false, cancelled: true });
          return;
        }
        done({ played: false });
      };

      audio.volume = this.volume;
      audio.src = url;
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek error before metadata loads
      }

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          if (token !== this.playbackToken) {
            done({ played: false, cancelled: true });
            return;
          }
          const errName = err instanceof Error ? err.name : String(err);
          if (errName === 'NotAllowedError') {
            callbacks.onNeedsUnlock?.();
            done({ played: false, needsUnlock: true });
            return;
          }
          done({ played: false });
        });
      }
    });
  }

  /**
   * Hardened browser SpeechSynthesis fallback (used only if audio file & server TTS are unavailable).
   * Retains activeUtterance on the instance to prevent Chromium GC mid-sentence dropouts.
   */
  public playSpeechSynthesisFallback(
    text: string,
    voice: SpeechSynthesisVoice | null,
    rate: number,
    pitch: number,
    callbacks: PlaybackCallbacks = {}
  ): Promise<PlayResult> {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      !text.trim()
    ) {
      return Promise.resolve({ played: false });
    }

    const token = ++this.playbackToken;
    this.stopCurrentNodesOnly();

    return new Promise<PlayResult>((resolve) => {
      if (token !== this.playbackToken) {
        resolve({ played: false, cancelled: true });
        return;
      }

      let settled = false;
      const done = (result: PlayResult) => {
        if (settled) return;
        settled = true;
        this.clearWatchdog();
        if (this.activeUtterance && token === this.playbackToken) {
          this.activeUtterance.onstart = null;
          this.activeUtterance.onend = null;
          this.activeUtterance.onerror = null;
          this.activeUtterance = null;
        }
        resolve(result);
      };

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        // Clear any wedged synthesis queue before speaking
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(text.trim());
        utterance.lang = 'th-TH';
        utterance.rate = rate;
        utterance.pitch = pitch;
        utterance.volume = this.volume;
        if (voice) {
          utterance.voice = voice;
        }

        // Retain reference so Chromium GC does not kill the utterance mid-speech
        this.activeUtterance = utterance;

        utterance.onstart = () => {
          if (token !== this.playbackToken || settled) return;
          callbacks.onUnlockDetected?.();
          callbacks.onStart?.();
        };

        utterance.onend = () => {
          if (token !== this.playbackToken) {
            done({ played: false, cancelled: true });
            return;
          }
          done({ played: true });
        };

        utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
          if (token !== this.playbackToken) {
            done({ played: false, cancelled: true });
            return;
          }
          const errCode = event?.error || '';
          if (errCode === 'not-allowed' || errCode === 'audio-busy') {
            callbacks.onNeedsUnlock?.();
            done({ played: false, needsUnlock: true });
            return;
          }
          done({ played: false });
        };

        const watchdogMs = Math.max(8000, Math.min(30000, text.length * 220));
        this.activeWatchdogId = window.setTimeout(() => {
          if (token !== this.playbackToken) return;
          try {
            window.speechSynthesis.cancel();
          } catch {
            // Ignore
          }
          done({ played: true });
        }, watchdogMs);

        window.speechSynthesis.speak(utterance);
      } catch {
        done({ played: false });
      }
    });
  }
}

export const audioPlaybackEngine = new AudioPlaybackEngine();
