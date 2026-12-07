import type { AuraEmoteId, EmoteMusicTrackId } from '../types/game';

export const EMOTE_MUSIC_VOLUME_STORAGE_KEY = 'ms3d_emote_music_volume_v1';
export const DEFAULT_EMOTE_MUSIC_VOLUME = 0.7;

export interface EmoteMusicSnapshot {
  activeEmoteId: AuraEmoteId;
  activeTrackId: EmoteMusicTrackId | null;
  isPlaying: boolean;
  ducked: boolean;
}

export interface EmoteMusicServiceApi {
  getSnapshot(): EmoteMusicSnapshot;
  subscribe(listener: (snapshot: EmoteMusicSnapshot) => void): () => void;
  unlock(): Promise<void>;
  playForEmote(emoteId: AuraEmoteId): Promise<void>;
  stop(): void;
  getVolume(): number;
  setVolume(v: number): void;
  onVolumeChange(listener: (v: number) => void): () => void;
  setDucked(ducked: boolean, reason?: string): void;
  dispose(): void;
}

export type EmoteMusicSnapshotListener = (snapshot: EmoteMusicSnapshot) => void;

const MUSIC_BASE_GAIN = 0.42;
const DUCK_MULTIPLIER = 0.20;

/**
 * Verified real audio files for emote background music.
 * - 3 shared viral emote tracks (/audio/*.m4a)
 * - 22 official anime/game character OST themes (/audio/themes/*.mp3)
 * Characters without a dedicated official theme (e.g. Astolfo) are intentionally
 * omitted here and return null from mapEmoteToTrack() — ZERO synth music remakes.
 */
export const ORIGINAL_AUDIO_URLS: Partial<Record<EmoteMusicTrackId, string>> = {
  // 3 Shared Viral Emote Tracks
  swagness: '/audio/swagness.m4a',
  heartburn_slowed: '/audio/heartburn_slowed.m4a',
  tsundere_beat: '/audio/tsundere_beat.m4a',
  // 8 Male Aura-Farming Official OST Themes
  jotaro_stardust_theme: '/audio/themes/jotaro_stardust_theme.mp3',
  gojo_hollow_void: '/audio/themes/gojo_hollow_void.mp3',
  sjw_shadow_arise: '/audio/themes/sjw_shadow_arise.mp3',
  piccolo_namek_theme: '/audio/themes/piccolo_namek_theme.mp3',
  uchiha_susanoo_theme: '/audio/themes/uchiha_susanoo_theme.mp3',
  gohan_beast_surge: '/audio/themes/gohan_beast_surge.mp3',
  batman_gotham_theme: '/audio/themes/batman_gotham_theme.mp3',
  aizen_treachery_theme: '/audio/themes/aizen_treachery_theme.mp3',
  // 14 Female / Anime Character Official OST Themes (Astolfo intentionally omitted)
  kurumi_clockwork_waltz: '/audio/themes/kurumi_clockwork_waltz.mp3',
  rimuru_slime_groove: '/audio/themes/rimuru_slime_groove.mp3',
  nezuko_bamboo_shamisen: '/audio/themes/nezuko_bamboo_shamisen.mp3',
  rem_maid_ice_chime: '/audio/themes/rem_maid_ice_chime.mp3',
  zero_two_darling_synth: '/audio/themes/zero_two_darling_synth.mp3',
  miku_vocaloid_160: '/audio/themes/miku_vocaloid_160.mp3',
  megumin_explosion_chant: '/audio/themes/megumin_explosion_chant.mp3',
  saber_avalon_anthem: '/audio/themes/saber_avalon_anthem.mp3',
  makima_control_pulse: '/audio/themes/makima_control_pulse.mp3',
  raiden_electro_koto: '/audio/themes/raiden_electro_koto.mp3',
  yor_assassin_tango: '/audio/themes/yor_assassin_tango.mp3',
  frieren_mana_lullaby: '/audio/themes/frieren_mana_lullaby.mp3',
  asuna_sword_step: '/audio/themes/asuna_sword_step.mp3',
  hu_tao_ghost_jig: '/audio/themes/hu_tao_ghost_jig.mp3',
  siesta_detective_waltz: '/audio/themes/siesta_detective_waltz.mp3',
};

type OneshotTimbre = 'clock' | 'slime_bubble' | 'shamisen';

export interface OneshotSynthPreset {
  mode: 'oneshot';
  bpm: number;
  timbre: OneshotTimbre;
  durationMs: number;
  stingerNotes: ReadonlyArray<{
    offsetSec: number;
    freq: number;
    durationSec: number;
    gain: number;
  }>;
  sweepStartHz: number;
  sweepEndHz: number;
  wetMix: number;
  delaySec: number;
}

export type SynthPreset = OneshotSynthPreset;
export type FormShiftSfxTrackId = 'kurumi_shift_sfx' | 'rimuru_shift_sfx' | 'nezuko_shift_sfx';

/**
 * Only the 3 short dual-form transformation SFX chimes remain here.
 * All synthetic background music loop remakes have been permanently removed.
 */
export const SYNTH_PRESETS: Record<FormShiftSfxTrackId, OneshotSynthPreset> = {
  kurumi_shift_sfx: {
    mode: 'oneshot',
    bpm: 120,
    timbre: 'clock',
    durationMs: 1350,
    stingerNotes: [
      { offsetSec: 0.0, freq: 880.0, durationSec: 0.22, gain: 0.24 },
      { offsetSec: 0.14, freq: 659.25, durationSec: 0.22, gain: 0.22 },
      { offsetSec: 0.28, freq: 523.25, durationSec: 0.26, gain: 0.24 },
      { offsetSec: 0.44, freq: 1046.5, durationSec: 0.55, gain: 0.26 },
      { offsetSec: 0.62, freq: 1318.5, durationSec: 0.65, gain: 0.22 },
    ],
    sweepStartHz: 220,
    sweepEndHz: 880,
    wetMix: 0.45,
    delaySec: 0.18,
  },
  rimuru_shift_sfx: {
    mode: 'oneshot',
    bpm: 126,
    timbre: 'slime_bubble',
    durationMs: 1300,
    stingerNotes: [
      { offsetSec: 0.0, freq: 392.0, durationSec: 0.16, gain: 0.22 },
      { offsetSec: 0.11, freq: 523.25, durationSec: 0.16, gain: 0.24 },
      { offsetSec: 0.22, freq: 659.25, durationSec: 0.18, gain: 0.25 },
      { offsetSec: 0.34, freq: 783.99, durationSec: 0.24, gain: 0.26 },
      { offsetSec: 0.48, freq: 1046.5, durationSec: 0.58, gain: 0.24 },
    ],
    sweepStartHz: 180,
    sweepEndHz: 1120,
    wetMix: 0.4,
    delaySec: 0.16,
  },
  nezuko_shift_sfx: {
    mode: 'oneshot',
    bpm: 138,
    timbre: 'shamisen',
    durationMs: 1400,
    stingerNotes: [
      { offsetSec: 0.0, freq: 293.66, durationSec: 0.25, gain: 0.26 },
      { offsetSec: 0.14, freq: 440.0, durationSec: 0.22, gain: 0.25 },
      { offsetSec: 0.28, freq: 587.33, durationSec: 0.25, gain: 0.26 },
      { offsetSec: 0.45, freq: 698.46, durationSec: 0.42, gain: 0.24 },
      { offsetSec: 0.62, freq: 880.0, durationSec: 0.62, gain: 0.24 },
    ],
    sweepStartHz: 140,
    sweepEndHz: 760,
    wetMix: 0.38,
    delaySec: 0.15,
  },
};

function isFormShiftSfxTrackId(trackId: EmoteMusicTrackId): trackId is FormShiftSfxTrackId {
  return (
    trackId === 'kurumi_shift_sfx' ||
    trackId === 'rimuru_shift_sfx' ||
    trackId === 'nezuko_shift_sfx'
  );
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_EMOTE_MUSIC_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function readStoredEmoteVolume(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_EMOTE_MUSIC_VOLUME;
    }
    const raw = window.localStorage.getItem(EMOTE_MUSIC_VOLUME_STORAGE_KEY);
    if (raw === null) return DEFAULT_EMOTE_MUSIC_VOLUME;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? clampVolume(parsed) : DEFAULT_EMOTE_MUSIC_VOLUME;
  } catch {
    return DEFAULT_EMOTE_MUSIC_VOLUME;
  }
}

function persistStoredEmoteVolume(volume: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(EMOTE_MUSIC_VOLUME_STORAGE_KEY, volume.toFixed(3));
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

export function mapEmoteToTrack(emoteId: AuraEmoteId): EmoteMusicTrackId | null {
  switch (emoteId) {
    case 'swag_walk':
    case 'piccolo_flex':
      return 'swagness';
    case 'heartburn_float':
    case 'monarch_domain':
      return 'heartburn_slowed';
    case 'tsundere_stomp':
      return 'tsundere_beat';
    // 3 Dual-Form Toggle SFX
    case 'kurumi_form_shift':
      return 'kurumi_shift_sfx';
    case 'rimuru_form_shift':
      return 'rimuru_shift_sfx';
    case 'nezuko_form_shift':
      return 'nezuko_shift_sfx';
    // 14 Female / Anime Character Official OST Themes
    case 'kurumi_zafkiel_time':
      return 'kurumi_clockwork_waltz';
    case 'rimuru_predator_bounce':
      return 'rimuru_slime_groove';
    case 'nezuko_bakketsu_bloom':
      return 'nezuko_bamboo_shamisen';
    case 'rem_oni_flail':
      return 'rem_maid_ice_chime';
    case 'zero_two_darling_dance':
      return 'zero_two_darling_synth';
    case 'miku_leek_idol':
      return 'miku_vocaloid_160';
    case 'megumin_explosion':
      return 'megumin_explosion_chant';
    case 'saber_excalibur_oath':
      return 'saber_avalon_anthem';
    case 'makima_bang':
      return 'makima_control_pulse';
    case 'raiden_musou_slash':
      return 'raiden_electro_koto';
    case 'yor_thorn_dance':
      return 'yor_assassin_tango';
    case 'frieren_zoltraak':
      return 'frieren_mana_lullaby';
    case 'asuna_starburst_flash':
      return 'asuna_sword_step';
    case 'hu_tao_spirit_march':
      return 'hu_tao_ghost_jig';
    // Astolfo has no dedicated official character theme on Fate/Apocrypha OST -> omitted
    case 'astolfo_bunny_hop':
      return null;
    case 'siesta_detective_musket':
      return 'siesta_detective_waltz';
    // 8 Male Aura-Farming Official OST Themes
    case 'jotaro_star_platinum':
      return 'jotaro_stardust_theme';
    case 'gojo_infinite_void':
      return 'gojo_hollow_void';
    case 'sjw_arise_shadow':
      return 'sjw_shadow_arise';
    case 'piccolo_special_beam':
      return 'piccolo_namek_theme';
    case 'uchiha_susanoo':
      return 'uchiha_susanoo_theme';
    case 'gohan_beast_cannon':
      return 'gohan_beast_surge';
    case 'batman_dark_knight':
      return 'batman_gotham_theme';
    case 'aizen_kurohitsugi':
      return 'aizen_treachery_theme';
    case 'none':
    default:
      return null;
  }
}

interface TrackOutputBus {
  dryInput: AudioNode;
  wetInput: AudioNode;
}

const MAX_MUSIC_AUDIO_CACHE = 6;

export class EmoteMusicService implements EmoteMusicServiceApi {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;

  private activeEmoteId: AuraEmoteId = 'none';
  private activeTrackId: EmoteMusicTrackId | null = null;
  private isPlaying = false;
  private ducked = false;
  private duckReasons: Set<string> = new Set();
  private volume: number = readStoredEmoteVolume();

  private sessionId = 0;
  private oneshotTimer: number | null = null;

  private activeSources: Set<AudioScheduledSourceNode> = new Set();
  private trackNodes: AudioNode[] = [];
  private trackBus: TrackOutputBus | null = null;

  private audioCache: Map<EmoteMusicTrackId, HTMLAudioElement> = new Map();
  private activeHtmlAudio: HTMLAudioElement | null = null;

  private listeners: Set<EmoteMusicSnapshotListener> = new Set();
  private volumeListeners: Set<(volume: number) => void> = new Set();

  private computeTargetGain(): number {
    return MUSIC_BASE_GAIN * this.volume * (this.ducked ? DUCK_MULTIPLIER : 1);
  }

  private computeHtmlAudioVolume(): number {
    return Math.min(
      1,
      Math.max(0, this.volume * (this.ducked ? DUCK_MULTIPLIER : 1) * 0.72)
    );
  }

  private applyHtmlAudioVolume(): void {
    const targetVol = this.computeHtmlAudioVolume();
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.volume = targetVol;
      } catch {
        // Ignore volume errors on detached media elements
      }
    }
    this.audioCache.forEach((audio) => {
      try {
        audio.volume = targetVol;
      } catch {
        // Ignore volume errors on cached media elements
      }
    });
  }

  private applyGain(immediate = false): void {
    this.applyHtmlAudioVolume();
    if (!this.ctx || !this.musicGain) return;
    const target = this.computeTargetGain();
    try {
      if (immediate || this.ctx.state !== 'running') {
        this.musicGain.gain.setValueAtTime(target, this.ctx.currentTime);
        this.musicGain.gain.value = target;
      } else {
        this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
      }
    } catch {
      this.musicGain.gain.value = target;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.musicGain = null;
    }
    if (!this.ctx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      try {
        const ctx = new Ctor();
        const gain = ctx.createGain();
        gain.gain.value = this.computeTargetGain();
        gain.connect(ctx.destination);
        this.ctx = ctx;
        this.musicGain = gain;
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private registerSource(
    source: AudioScheduledSourceNode,
    auxNodes: AudioNode[]
  ): void {
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      try {
        source.disconnect();
      } catch {
        // Ignore cleanup errors
      }
      for (const node of auxNodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    };
  }

  private createOneshotBus(ctx: AudioContext, preset: OneshotSynthPreset): TrackOutputBus {
    if (!this.musicGain) {
      throw new Error('Missing musicGain');
    }

    const trackMaster = ctx.createGain();
    trackMaster.gain.value = 1;
    trackMaster.connect(this.musicGain);
    this.trackNodes.push(trackMaster);

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.92;
    dryGain.connect(trackMaster);

    const wetInput = ctx.createGain();
    wetInput.gain.value = preset.wetMix;

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = preset.delaySec;

    const feedbackFilter = ctx.createBiquadFilter();
    feedbackFilter.type = 'lowpass';
    feedbackFilter.frequency.value = 2400;
    feedbackFilter.Q.value = 0.7;

    const feedbackGain = ctx.createGain();
    feedbackGain.gain.value = 0.28;

    const wetReturn = ctx.createGain();
    wetReturn.gain.value = 0.48;

    wetInput.connect(delay);
    delay.connect(feedbackFilter);
    feedbackFilter.connect(feedbackGain);
    feedbackGain.connect(delay);
    feedbackFilter.connect(wetReturn);
    wetReturn.connect(trackMaster);

    this.trackNodes.push(
      dryGain,
      wetInput,
      delay,
      feedbackFilter,
      feedbackGain,
      wetReturn
    );

    return { dryInput: dryGain, wetInput };
  }

  private clearActiveAudio(): void {
    this.sessionId += 1;
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // Ignore HTMLAudio teardown errors
      }
      this.activeHtmlAudio = null;
    }
    if (this.oneshotTimer !== null) {
      if (typeof window !== 'undefined') {
        window.clearTimeout(this.oneshotTimer);
      } else {
        clearTimeout(this.oneshotTimer);
      }
      this.oneshotTimer = null;
    }

    const sources = Array.from(this.activeSources);
    this.activeSources.clear();
    for (const source of sources) {
      try {
        source.onended = null;
        source.stop(0);
      } catch {
        // Ignore already-stopped source errors
      }
      try {
        source.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    for (const node of this.trackNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.trackNodes = [];
    this.trackBus = null;
  }

  private emitSnapshot(): void {
    const snapshot = this.getSnapshot();
    this.listeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  getSnapshot(): EmoteMusicSnapshot {
    return {
      activeEmoteId: this.activeEmoteId,
      activeTrackId: this.activeTrackId,
      isPlaying: this.isPlaying,
      ducked: this.ducked,
    };
  }

  subscribe(listener: EmoteMusicSnapshotListener): () => void {
    this.listeners.add(listener);
    try {
      listener(this.getSnapshot());
    } catch {
      // Isolate subscriber errors
    }
    return () => {
      this.listeners.delete(listener);
    };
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

  async playForEmote(emoteId: AuraEmoteId): Promise<void> {
    const trackId = mapEmoteToTrack(emoteId);

    // Single-track mutex: immediately tear down any active audio first
    this.clearActiveAudio();

    if (!trackId) {
      const changed =
        this.activeEmoteId !== 'none' ||
        this.activeTrackId !== null ||
        this.isPlaying;
      this.activeEmoteId = 'none';
      this.activeTrackId = null;
      this.isPlaying = false;
      if (changed) {
        this.emitSnapshot();
      }
      return;
    }

    const activeSession = this.sessionId;

    // 1. Short one-shot dual-form transformation SFX chimes (not background music)
    if (isFormShiftSfxTrackId(trackId)) {
      const preset = SYNTH_PRESETS[trackId];
      this.activeEmoteId = emoteId;
      this.activeTrackId = trackId;
      this.isPlaying = true;
      this.emitSnapshot();

      const setTimeoutFn =
        typeof window !== 'undefined' ? window.setTimeout : setTimeout;
      this.oneshotTimer = setTimeoutFn(() => {
        if (activeSession !== this.sessionId) return;
        this.oneshotTimer = null;
        if (this.isPlaying) {
          this.isPlaying = false;
          this.emitSnapshot();
        }
      }, preset.durationMs) as unknown as number;

      const ctx = this.ensureContext();
      if (!ctx || !this.musicGain) {
        return;
      }

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      this.applyGain(true);
      this.trackBus = this.createOneshotBus(ctx, preset);
      this.playOneshotStinger(ctx, this.trackBus, preset, ctx.currentTime + 0.015);
      return;
    }

    // 2. Real official audio tracks ONLY — NEVER fall back to synthetic music remakes
    const originalUrl = ORIGINAL_AUDIO_URLS[trackId];
    if (!originalUrl) {
      const changed =
        this.activeEmoteId !== 'none' ||
        this.activeTrackId !== null ||
        this.isPlaying;
      this.activeEmoteId = 'none';
      this.activeTrackId = null;
      this.isPlaying = false;
      if (changed) {
        this.emitSnapshot();
      }
      return;
    }

    this.activeEmoteId = emoteId;
    this.activeTrackId = trackId;
    this.isPlaying = true;
    this.emitSnapshot();

    if (typeof Audio === 'undefined') {
      // Headless Node test environment: keep deterministic snapshot without synth fallback
      return;
    }

    try {
      let audio = this.audioCache.get(trackId);
      if (audio) {
        this.audioCache.delete(trackId);
        this.audioCache.set(trackId, audio);
      } else {
        audio = new Audio(originalUrl);
        audio.preload = 'auto';
        this.audioCache.set(trackId, audio);
        if (this.audioCache.size > MAX_MUSIC_AUDIO_CACHE) {
          for (const [oldestKey, oldestAudio] of this.audioCache.entries()) {
            if (this.audioCache.size <= MAX_MUSIC_AUDIO_CACHE) break;
            if (oldestKey === trackId || oldestAudio === this.activeHtmlAudio) continue;
            this.audioCache.delete(oldestKey);
            this.releaseHtmlAudio(oldestAudio);
          }
        }
      }
      audio.loop = true;
      audio.currentTime = 0;
      audio.volume = this.computeHtmlAudioVolume();
      this.activeHtmlAudio = audio;

      await audio.play();
      if (activeSession !== this.sessionId) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore superseded playback stop error
        }
      }
    } catch {
      // Autoplay blocked or load error: stop cleanly without any synth remake fallback
      if (this.activeHtmlAudio) {
        try {
          this.activeHtmlAudio.pause();
          this.activeHtmlAudio.currentTime = 0;
        } catch {
          // Ignore cleanup error
        }
        this.activeHtmlAudio = null;
      }
      if (activeSession === this.sessionId && this.isPlaying) {
        this.isPlaying = false;
        this.emitSnapshot();
      }
    }
  }

  stop(): void {
    const changed =
      this.activeEmoteId !== 'none' ||
      this.activeTrackId !== null ||
      this.isPlaying;
    this.clearActiveAudio();
    this.activeEmoteId = 'none';
    this.activeTrackId = null;
    this.isPlaying = false;
    if (changed) {
      this.emitSnapshot();
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(v: number): void {
    const next = clampVolume(v);
    this.volume = next;
    persistStoredEmoteVolume(next);
    this.applyGain(false);
    this.volumeListeners.forEach((listener) => {
      try {
        listener(next);
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  onVolumeChange(listener: (v: number) => void): () => void {
    this.volumeListeners.add(listener);
    return () => {
      this.volumeListeners.delete(listener);
    };
  }

  setDucked(ducked: boolean, reason = 'default'): void {
    const key = reason || 'default';
    if (ducked) {
      this.duckReasons.add(key);
    } else {
      this.duckReasons.delete(key);
    }
    const next = this.duckReasons.size > 0;
    if (this.ducked === next) return;
    this.ducked = next;
    this.applyGain(false);
    this.emitSnapshot();
  }

  private releaseHtmlAudio(audio: HTMLAudioElement): void {
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.src = '';
      audio.load?.();
    } catch {
      // Ignore detached HTMLAudioElement teardown errors
    }
  }

  dispose(): void {
    this.clearActiveAudio();
    this.audioCache.forEach((audio) => this.releaseHtmlAudio(audio));
    this.audioCache.clear();
    this.listeners.clear();
    this.volumeListeners.clear();
    this.activeEmoteId = 'none';
    this.activeTrackId = null;
    this.isPlaying = false;
    this.ducked = false;
    this.duckReasons.clear();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.musicGain = null;
  }

  // ============================================================================
  // Dual-Form Transformation One-Shot SFX Helpers (3 UI Shift Cues Only)
  // ============================================================================

  private triggerImpactSub(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.09);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(210, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

    osc.connect(lp);
    lp.connect(env);
    env.connect(dest);

    this.registerSource(osc, [lp, env]);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private triggerOneshotNote(
    ctx: AudioContext,
    bus: TrackOutputBus,
    timbre: OneshotTimbre,
    time: number,
    freq: number,
    peakGain: number,
    durationSec: number
  ): void {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscBGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const wetSend = ctx.createGain();

    let attack = 0.008;

    switch (timbre) {
      case 'clock':
        oscA.type = 'triangle';
        oscA.frequency.setValueAtTime(freq, time);
        oscB.type = 'sine';
        oscB.frequency.setValueAtTime(freq * 3, time);
        oscBGain.gain.value = 0.2;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(Math.min(5000, freq * 2.5), time);
        filter.Q.setValueAtTime(1.2, time);
        attack = 0.004;
        break;
      case 'slime_bubble':
        oscA.type = 'sine';
        oscA.frequency.setValueAtTime(freq * 0.88, time);
        oscA.frequency.exponentialRampToValueAtTime(freq, time + 0.045);
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(freq * 2, time);
        oscBGain.gain.value = 0.15;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3200, time);
        filter.Q.setValueAtTime(2.6, time);
        attack = 0.012;
        break;
      case 'shamisen':
      default:
        oscA.type = 'sawtooth';
        oscA.frequency.setValueAtTime(freq, time);
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(freq * 1.5, time);
        oscBGain.gain.value = 0.25;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3400, time);
        filter.frequency.exponentialRampToValueAtTime(900, time + durationSec);
        filter.Q.setValueAtTime(1.4, time);
        attack = 0.003;
        break;
    }

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    wetSend.gain.value = 0.55;

    oscA.connect(filter);
    oscB.connect(oscBGain);
    oscBGain.connect(filter);
    filter.connect(env);
    env.connect(bus.dryInput);
    if (bus.wetInput !== bus.dryInput) {
      env.connect(wetSend);
      wetSend.connect(bus.wetInput);
    }

    this.registerSource(oscA, [oscBGain, filter, env, wetSend]);
    this.registerSource(oscB, []);

    const stopAt = time + durationSec + 0.03;
    oscA.start(time);
    oscA.stop(stopAt);
    oscB.start(time);
    oscB.stop(stopAt);
  }

  private playOneshotStinger(
    ctx: AudioContext,
    bus: TrackOutputBus,
    preset: OneshotSynthPreset,
    startTime: number
  ): void {
    const sweepOsc = ctx.createOscillator();
    const sweepFilter = ctx.createBiquadFilter();
    const sweepEnv = ctx.createGain();

    sweepOsc.type = preset.timbre === 'clock' ? 'triangle' : 'sawtooth';
    sweepOsc.frequency.setValueAtTime(preset.sweepStartHz, startTime);
    sweepOsc.frequency.exponentialRampToValueAtTime(preset.sweepEndHz, startTime + 0.72);

    sweepFilter.type = 'bandpass';
    sweepFilter.frequency.setValueAtTime(preset.sweepStartHz * 2, startTime);
    sweepFilter.frequency.exponentialRampToValueAtTime(preset.sweepEndHz * 2.2, startTime + 0.72);
    sweepFilter.Q.setValueAtTime(1.6, startTime);

    sweepEnv.gain.setValueAtTime(0.0001, startTime);
    sweepEnv.gain.linearRampToValueAtTime(0.22, startTime + 0.14);
    sweepEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.95);

    sweepOsc.connect(sweepFilter);
    sweepFilter.connect(sweepEnv);
    sweepEnv.connect(bus.dryInput);
    if (bus.wetInput !== bus.dryInput) {
      sweepEnv.connect(bus.wetInput);
    }
    this.registerSource(sweepOsc, [sweepFilter, sweepEnv]);
    sweepOsc.start(startTime);
    sweepOsc.stop(startTime + 1.0);

    this.triggerImpactSub(ctx, bus.dryInput, startTime, 0.38);
    this.triggerImpactSub(ctx, bus.dryInput, startTime + 0.44, 0.34);

    for (const note of preset.stingerNotes) {
      this.triggerOneshotNote(
        ctx,
        bus,
        preset.timbre,
        startTime + note.offsetSec,
        note.freq,
        note.gain,
        note.durationSec
      );
    }
  }
}

export const emoteMusicService: EmoteMusicServiceApi = new EmoteMusicService();
export default emoteMusicService;
