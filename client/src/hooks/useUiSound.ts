import { useMemo } from 'react';

function getAudioCtxCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

class UiSoundSynthesizer {
  private ctx: AudioContext | null = null;
  private volume = 0.7;
  private lastHoverAt = 0;
  private lastClickAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
    }
    if (!this.ctx) {
      const Ctor = getAudioCtxCtor();
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(v: number): void {
    if (!Number.isFinite(v)) return;
    this.volume = Math.max(0, Math.min(1, v));
  }

  getVolume(): number {
    return this.volume;
  }

  /** Triangle 1420Hz -> 920Hz in 18ms, gain 0.032, throttled 48ms */
  playHoverTick(): void {
    if (this.volume <= 0.001) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 48) return;
    this.lastHoverAt = now;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    const t1 = t0 + 0.018;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1420, t0);
    osc.frequency.exponentialRampToValueAtTime(920, t1);

    const peak = Math.max(0.0001, 0.032 * this.volume);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };
    osc.start(t0);
    osc.stop(t1 + 0.005);
  }

  /** Sine 760Hz -> 420Hz in 30ms, gain 0.12, throttled 35ms */
  playClick(): void {
    if (this.volume <= 0.001) return;
    const now = performance.now();
    if (now - this.lastClickAt < 35) return;
    this.lastClickAt = now;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    const t1 = t0 + 0.03;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t0);
    osc.frequency.exponentialRampToValueAtTime(420, t1);

    const peak = Math.max(0.0001, 0.12 * this.volume);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };
    osc.start(t0);
    osc.stop(t1 + 0.005);
  }

  /** Two-note paper bell chime for Settings SFX test button */
  playTestSfx(): void {
    const vol = Math.max(0.15, this.volume);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [
      { freq: 659.25, offset: 0, dur: 0.09 },
      { freq: 987.77, offset: 0.075, dur: 0.16 },
    ];
    for (const note of notes) {
      const t0 = ctx.currentTime + note.offset;
      const t1 = t0 + note.dur;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.14 * vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore cleanup errors
        }
      };
      osc.start(t0);
      osc.stop(t1 + 0.01);
    }
  }
}

export const uiAudio = new UiSoundSynthesizer();

export function setUiSfxVolume(v: number): void {
  uiAudio.setVolume(v);
}

export function useUiSound() {
  return useMemo(
    () => ({
      playHoverTick: () => uiAudio.playHoverTick(),
      playClick: () => uiAudio.playClick(),
      playTestSfx: () => uiAudio.playTestSfx(),
    }),
    []
  );
}
