import type { ReviveEffectKind } from '../types/game';
import { soundService } from './soundService';
import { emoteMusicService } from './emoteMusicService';

const REVIVE_AUDIO_URLS: Partial<Record<ReviveEffectKind, string>> = {
  monster_reborn: '/audio/revive/monster_reborn.mp3',
  totem_of_undying: '/audio/revive/totem_undying.mp3',
  subaru_rbd: '/audio/revive/subaru_rbd.mp3',
};

const REVIVE_DUCK_MS: Record<ReviveEffectKind, number> = {
  monster_reborn: 2600,
  totem_of_undying: 3200,
  subaru_rbd: 4800,
  uno_reverse: 1800,
};

class ReviveEffectService {
  private audioCache = new Map<ReviveEffectKind, HTMLAudioElement>();
  private activeAudio: HTMLAudioElement | null = null;
  private duckTimer: number | null = null;

  play(effect: ReviveEffectKind): void {
    if (typeof window === 'undefined') return;
    const vol = Math.max(0, Math.min(1, soundService.getVolume()));
    if (vol <= 0.005) return;

    this.stopCurrent();

    emoteMusicService.setDucked(true, 'revive_fx');
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
    }
    this.duckTimer = window.setTimeout(() => {
      emoteMusicService.setDucked(false, 'revive_fx');
      this.duckTimer = null;
    }, REVIVE_DUCK_MS[effect] ?? 2800);

    if (effect === 'uno_reverse') {
      this.playUnoReverseSynth(vol);
      return;
    }

    const url = REVIVE_AUDIO_URLS[effect];
    if (!url || typeof Audio === 'undefined') return;

    let audio = this.audioCache.get(effect);
    if (!audio) {
      audio = new Audio(url);
      audio.preload = 'auto';
      this.audioCache.set(effect, audio);
    }
    audio.currentTime = 0;
    audio.volume = Math.min(1, vol * 0.95);
    this.activeAudio = audio;
    void audio.play().catch(() => {
      // Ignore autoplay restrictions
    });
  }

  private playUnoReverseSynth(vol: number): void {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(Math.min(0.85, vol * 0.7), now);
      master.connect(ctx.destination);

      // 1. Crisp card-snap transient
      const snapOsc = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snapOsc.type = 'triangle';
      snapOsc.frequency.setValueAtTime(1400, now);
      snapOsc.frequency.exponentialRampToValueAtTime(220, now + 0.07);
      snapGain.gain.setValueAtTime(0.9, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      snapOsc.connect(snapGain);
      snapGain.connect(master);
      snapOsc.start(now);
      snapOsc.stop(now + 0.09);

      // 2. Iconic tape-reverse upward pitch sweep
      const revOsc = ctx.createOscillator();
      const revGain = ctx.createGain();
      revOsc.type = 'sawtooth';
      revOsc.frequency.setValueAtTime(180, now + 0.06);
      revOsc.frequency.exponentialRampToValueAtTime(980, now + 0.36);
      revGain.gain.setValueAtTime(0.01, now + 0.06);
      revGain.gain.linearRampToValueAtTime(0.45, now + 0.32);
      revGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      revOsc.connect(revGain);
      revGain.connect(master);
      revOsc.start(now + 0.06);
      revOsc.stop(now + 0.44);

      // 3. Punchy UNO Reverse slam chord
      [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + 0.36);
        g.gain.setValueAtTime(0.32, now + 0.36);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        o.connect(g);
        g.connect(master);
        o.start(now + 0.36);
        o.stop(now + 1.0);
      });

      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 1200);
    } catch {
      // Ignore WebAudio errors
    }
  }

  private stopCurrent(): void {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeAudio = null;
    }
  }
}

export const reviveEffectService = new ReviveEffectService();
