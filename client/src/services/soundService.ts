import type { GamePhase, SoundServiceApi } from '../types/game';

const STORAGE_KEY_GAME_VOLUME = 'ms3d_game_volume_v1';
const DEFAULT_GAME_VOLUME = 0.65;

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_GAME_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function readStoredVolume(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_GAME_VOLUME;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY_GAME_VOLUME);
    if (raw === null) return DEFAULT_GAME_VOLUME;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? clampVolume(parsed) : DEFAULT_GAME_VOLUME;
  } catch {
    return DEFAULT_GAME_VOLUME;
  }
}

function persistStoredVolume(volume: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY_GAME_VOLUME, volume.toFixed(3));
  } catch {
    // Ignore storage access errors
  }
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export class SoundService implements SoundServiceApi {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume: number = readStoredVolume();
  private volumeListeners: Set<(volume: number) => void> = new Set();

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.masterGain = null;
    }
    if (!this.ctx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      try {
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = this.volume;
        master.connect(ctx.destination);
        this.ctx = ctx;
        this.masterGain = master;
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  getVolume(): number {
    return this.volume;
  }

  onVolumeChange(listener: (volume: number) => void): () => void {
    this.volumeListeners.add(listener);
    return () => {
      this.volumeListeners.delete(listener);
    };
  }

  setVolume(v: number): void {
    const next = clampVolume(v);
    this.volume = next;
    persistStoredVolume(next);

    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(next, this.ctx.currentTime, 0.015);
      } catch {
        this.masterGain.gain.value = next;
      }
    }

    this.volumeListeners.forEach((listener) => {
      try {
        listener(next);
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Autoplay restriction until next user gesture
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    peakGain = 0.25,
    delaySec = 0
  ): void {
    if (this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const startTime = ctx.currentTime + Math.max(0, delaySec);
    const stopTime = startTime + Math.max(0.03, durationSec);

    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    if (Math.abs(freqEnd - freqStart) > 1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), stopTime);
    }

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.02, durationSec * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, stopTime);

    osc.connect(env);
    env.connect(this.masterGain);

    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };

    osc.start(startTime);
    osc.stop(stopTime + 0.01);
  }

  private playNoiseBurst(durationSec: number, filterFreq: number, peakGain = 0.25): void {
    if (this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);

    const env = ctx.createGain();
    const now = ctx.currentTime;
    env.gain.setValueAtTime(peakGain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    source.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    source.onended = () => {
      try {
        source.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };

    source.start(now);
    source.stop(now + durationSec + 0.01);
  }

  playPhaseCue(phase: GamePhase): void {
    if (phase === 'LOBBY') return;

    if (phase === 'ROLE_REVEAL') {
      this.playTone(330, 440, 0.22, 'triangle', 0.18, 0);
      this.playTone(493.88, 659.25, 0.3, 'sine', 0.16, 0.14);
      return;
    }

    if (phase.startsWith('NIGHT_')) {
      // Deep nocturnal chime
      this.playTone(220, 146.83, 0.42, 'sine', 0.2, 0);
      this.playTone(293.66, 220, 0.35, 'triangle', 0.12, 0.12);
      return;
    }

    if (phase === 'MORNING_ANNOUNCEMENT' || phase === 'DAY_DISCUSSION') {
      // Warm dawn fifth interval
      this.playTone(440, 440, 0.22, 'triangle', 0.16, 0);
      this.playTone(659.25, 659.25, 0.32, 'sine', 0.18, 0.12);
      return;
    }

    if (phase === 'DAY_VOTING') {
      this.playTone(392, 392, 0.14, 'triangle', 0.2, 0);
      this.playTone(523.25, 523.25, 0.22, 'triangle', 0.2, 0.14);
      return;
    }

    if (phase === 'VOTE_RESULT') {
      this.playTone(261.63, 196, 0.36, 'sawtooth', 0.1, 0);
      return;
    }

    if (phase === 'HUNTER_SHOT') {
      this.playHunterShot();
      return;
    }

    if (phase === 'GAME_OVER') {
      this.playTone(392, 392, 0.18, 'triangle', 0.18, 0);
      this.playTone(493.88, 493.88, 0.18, 'triangle', 0.18, 0.15);
      this.playTone(587.33, 587.33, 0.36, 'sine', 0.2, 0.3);
    }
  }

  playCardFlip(): void {
    this.playNoiseBurst(0.09, 2400, 0.14);
    this.playTone(520, 780, 0.12, 'sine', 0.12, 0.02);
  }

  playVoteCast(): void {
    this.playTone(340, 260, 0.1, 'triangle', 0.18, 0);
    this.playTone(520, 620, 0.12, 'sine', 0.14, 0.06);
  }

  playHunterShot(): void {
    this.playNoiseBurst(0.32, 1600, 0.36);
    this.playTone(180, 55, 0.28, 'sawtooth', 0.22, 0);
  }

  playEventAlert(): void {
    this.playTone(587.33, 587.33, 0.16, 'triangle', 0.18, 0);
    this.playTone(783.99, 783.99, 0.22, 'triangle', 0.18, 0.14);
    this.playTone(1046.5, 1046.5, 0.3, 'sine', 0.14, 0.28);
  }

  playToastTone(tone: 'error' | 'info' | 'success'): void {
    if (tone === 'success') {
      this.playTone(523.25, 523.25, 0.12, 'sine', 0.14, 0);
      this.playTone(659.25, 659.25, 0.16, 'sine', 0.14, 0.09);
      return;
    }
    if (tone === 'error') {
      this.playTone(240, 175, 0.18, 'sawtooth', 0.1, 0);
      return;
    }
    this.playTone(480, 520, 0.12, 'sine', 0.11, 0);
  }

  dispose(): void {
    this.volumeListeners.clear();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.masterGain = null;
  }
}

export const soundService = new SoundService();
export default soundService;
