import { CHARACTER_SIGNATURE_META, type SignatureSfxProfile } from '../config/constants';
import type { AuraEmoteId } from '../types/game';
import { emoteMusicService } from './emoteMusicService';
import { soundService } from './soundService';

export const EMOTE_VOICE_STORAGE_KEY = 'ms3d_emote_voice_enabled_v1';

export type VoiceEnabledListener = (enabled: boolean) => void;

export interface EmoteVoiceDebugState {
  activeEmoteId: AuraEmoteId | null;
  sessionId: number;
  isPlaying: boolean;
  decodedDurationSec: number;
  startedAtMs: number;
  triggerCount: number;
  completedCount: number;
  lastCompletedEmoteId: AuraEmoteId | null;
  lastError: string | null;
}

export interface EmoteVoiceServiceApi {
  playSignatureEmote(
    emoteId: AuraEmoteId,
    opts?: { duckMusic?: boolean }
  ): Promise<void>;
  stop(): void;
  isVoiceEnabled(): boolean;
  setVoiceEnabled(enabled: boolean): void;
  subscribe(listener: VoiceEnabledListener): () => void;
  getPlaybackDebugState(): EmoteVoiceDebugState;
  dispose(): void;
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.65;
  return Math.min(1, Math.max(0, value));
}

function readStoredVoiceEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return true;
    }
    const raw = window.localStorage.getItem(EMOTE_VOICE_STORAGE_KEY);
    if (raw === null) return true;
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'false' || normalized === '0' || normalized === 'off') {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

function persistVoiceEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(EMOTE_VOICE_STORAGE_KEY, enabled ? 'true' : 'false');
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

const SFX_DEFAULT_GAIN = 0.72;
const SFX_REAL_VOICE_GAIN = 0.26;
const VOICE_NORMALIZED_GAIN = 1.0;
const VOICE_MAX_DURATION_SEC = 15.0;
const VOICE_FADEOUT_SEC = 0.45;
const VOICE_FADEIN_SEC = 0.012;
const VOICE_TARGET_PEAK = 0.90;
const VOICE_TARGET_RMS = 0.26;
const VOICE_MIN_NORM_GAIN = 0.58;
const VOICE_MAX_NORM_GAIN = 1.65;
const VOICE_CACHE_VERSION = 'v13';
const SAME_EMOTE_MICRO_DEDUP_MS = 150;

function withCacheBuster(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}v=${VOICE_CACHE_VERSION}`;
}

/**
 * Emotes backed by verified real anime seiyuu MP3 clips (populated by
 * tools/audio/fetch_anime_voices.py). When one of these plays with voice
 * enabled, synthetic SFX gain dials back to SFX_REAL_VOICE_GAIN (0.42) so
 * the authentic seiyuu vocal shines cleanly over SFX and ducked Emote Music.
 */
const REAL_ANIME_VOICE_EMOTES: ReadonlySet<AuraEmoteId> = new Set<AuraEmoteId>([
  'jotaro_star_platinum',
  'kurumi_zafkiel_time',
  'gojo_infinite_void',
  'sjw_arise_shadow',
  'piccolo_special_beam',
  'uchiha_susanoo',
  'gohan_beast_cannon',
  'batman_dark_knight',
  'aizen_kurohitsugi',
  'megumin_explosion',
  'raiden_musou_slash',
  'saber_excalibur_oath',
  'makima_bang',
  'rimuru_predator_bounce',
  'nezuko_bakketsu_bloom',
  'rem_oni_flail',
  'zero_two_darling_dance',
  'miku_leek_idol',
  'yor_thorn_dance',
  'frieren_zoltraak',
  'asuna_starburst_flash',
  'hu_tao_spirit_march',
  'astolfo_bunny_hop',
  'siesta_detective_musket',
]);

interface DecodedVoiceClip {
  buffer: AudioBuffer;
  normGain: number;
}

function computeBufferNormalizationGain(buffer: AudioBuffer): number {
  const channelCount = buffer.numberOfChannels;
  if (channelCount === 0 || buffer.length === 0) return 1;

  const maxSamples = Math.min(
    buffer.length,
    Math.max(1, Math.floor(buffer.sampleRate * VOICE_MAX_DURATION_SEC))
  );
  const stride = Math.max(1, Math.floor(maxSamples / 16000));

  let peak = 0;
  let sumSq = 0;
  let count = 0;

  for (let ch = 0; ch < channelCount; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < maxSamples; i += stride) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
      sumSq += abs * abs;
      count += 1;
    }
  }

  if (peak < 1e-4 || count === 0) return 1;
  const rms = Math.sqrt(sumSq / count);
  const rmsGain = rms > 1e-4 ? VOICE_TARGET_RMS / rms : 1;
  const peakLimitGain = VOICE_TARGET_PEAK / peak;
  // Balance perceived RMS loudness while keeping peaks well within DynamicsCompressor headroom
  const ideal = Math.min(rmsGain, peakLimitGain * 1.35);
  return Math.min(VOICE_MAX_NORM_GAIN, Math.max(VOICE_MIN_NORM_GAIN, ideal));
}

const SFX_DUCK_MIN_MS: Record<SignatureSfxProfile, number> = {
  time_stop: 1950,
  clock_gun: 1650,
  void_purple: 1700,
  shadow_arise: 1600,
  beam_charge: 1550,
  susanoo_flame: 1600,
  beast_lightning: 1550,
  bat_swarm: 1500,
  coffin_shatter: 1750,
  explosion: 2100,
  electro_slash: 1550,
  excalibur_beam: 1750,
  bang_shot: 1350,
  slime_vortex: 1300,
  blood_flame: 1450,
  oni_ice: 1400,
  darling_petal: 1400,
  idol_stage: 1400,
  thorn_slash: 1350,
  zoltraak_beam: 1550,
  rapier_flash: 1400,
  spirit_butterfly: 1400,
  paladin_star: 1450,
};

const MAX_VOICE_BUFFER_CACHE = 8;
const MAX_VOICE_HTML_AUDIO_CACHE = 6;

export class EmoteVoiceService implements EmoteVoiceServiceApi {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private voiceCompressor: DynamicsCompressorNode | null = null;
  private voiceGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private voiceEnabled: boolean = readStoredVoiceEnabled();
  private volume: number = clampVolume(soundService.getVolume());
  private sfxVoiceDucked = false;
  private unsubscribeVolume: (() => void) | null = null;
  private listeners: Set<VoiceEnabledListener> = new Set();

  private sessionId = 0;
  private activeSources: Set<AudioScheduledSourceNode> = new Set();
  private voiceBufferCache: Map<AuraEmoteId, DecodedVoiceClip> = new Map();
  private voiceLoadInflight: Map<AuraEmoteId, Promise<DecodedVoiceClip | null>> = new Map();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceGain: GainNode | null = null;
  private audioCache: Map<AuraEmoteId, HTMLAudioElement> = new Map();
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private htmlVoiceCapTimer: number | null = null;
  private duckMinTimer: number | null = null;
  private duckSafetyTimer: number | null = null;
  private sfxWindowDone = true;
  private voiceAudioDone = true;

  private activeEmoteId: AuraEmoteId | null = null;
  private lastTriggerEmoteId: AuraEmoteId | null = null;
  private lastTriggerAtMs = 0;
  private decodedDurationSec = 0;
  private startedAtMs = 0;
  private triggerCount = 0;
  private completedCount = 0;
  private lastCompletedEmoteId: AuraEmoteId | null = null;
  private lastError: string | null = null;

  constructor() {
    this.ensureVolumeSubscription();
    if (typeof window !== 'undefined') {
      (window as unknown as { __emoteVoiceDebug?: () => EmoteVoiceDebugState }).__emoteVoiceDebug =
        () => this.getPlaybackDebugState();
    }
  }

  getPlaybackDebugState(): EmoteVoiceDebugState {
    return {
      activeEmoteId: this.activeEmoteId,
      sessionId: this.sessionId,
      isPlaying: !this.voiceAudioDone,
      decodedDurationSec: this.decodedDurationSec,
      startedAtMs: this.startedAtMs,
      triggerCount: this.triggerCount,
      completedCount: this.completedCount,
      lastCompletedEmoteId: this.lastCompletedEmoteId,
      lastError: this.lastError,
    };
  }

  private ensureVolumeSubscription(): void {
    if (this.unsubscribeVolume) return;
    this.volume = clampVolume(soundService.getVolume());
    this.unsubscribeVolume = soundService.onVolumeChange((nextVol) => {
      this.volume = clampVolume(nextVol);
      this.applyMasterVolume();
    });
  }

  private computeSfxGain(): number {
    const base = this.sfxVoiceDucked ? SFX_REAL_VOICE_GAIN : SFX_DEFAULT_GAIN;
    return base * this.volume;
  }

  private computeVoiceGain(): number {
    return Math.min(1, Math.max(0, VOICE_NORMALIZED_GAIN * this.volume));
  }

  private applyMasterVolume(immediate = false): void {
    const voiceTarget = this.computeVoiceGain();
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.volume = voiceTarget;
      } catch {
        // Ignore volume update errors on detached audio
      }
    }
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      const sfxTarget = this.computeSfxGain();
      try {
        if (immediate) {
          this.sfxGain.gain.cancelScheduledValues(now);
          this.sfxGain.gain.setValueAtTime(sfxTarget, now);
        } else {
          this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.02);
        }
      } catch {
        this.sfxGain.gain.value = sfxTarget;
      }
    }

    if (this.voiceGain) {
      try {
        if (immediate) {
          this.voiceGain.gain.cancelScheduledValues(now);
          this.voiceGain.gain.setValueAtTime(voiceTarget, now);
        } else {
          this.voiceGain.gain.setTargetAtTime(voiceTarget, now, 0.02);
        }
      } catch {
        this.voiceGain.gain.value = voiceTarget;
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.sfxGain = null;
      this.voiceCompressor = null;
      this.voiceGain = null;
      this.noiseBuffer = null;
    }
    if (!this.ctx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      try {
        const ctx = new Ctor();

        const sfxGain = ctx.createGain();
        sfxGain.gain.value = this.computeSfxGain();
        sfxGain.connect(ctx.destination);

        // Voice mastering chain: DynamicsCompressorNode -> normalized voiceGain (~0.88 * master volume)
        const voiceCompressor = ctx.createDynamicsCompressor();
        voiceCompressor.threshold.setValueAtTime(-16, ctx.currentTime);
        voiceCompressor.knee.setValueAtTime(14, ctx.currentTime);
        voiceCompressor.ratio.setValueAtTime(6, ctx.currentTime);
        voiceCompressor.attack.setValueAtTime(0.004, ctx.currentTime);
        voiceCompressor.release.setValueAtTime(0.16, ctx.currentTime);

        const voiceGain = ctx.createGain();
        voiceGain.gain.value = this.computeVoiceGain();

        voiceCompressor.connect(voiceGain);
        voiceGain.connect(ctx.destination);

        this.ctx = ctx;
        this.sfxGain = sfxGain;
        this.voiceCompressor = voiceCompressor;
        this.voiceGain = voiceGain;
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleCount = Math.max(2048, Math.floor(ctx.sampleRate * 1.5));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private registerSource(source: AudioScheduledSourceNode, auxNodes: AudioNode[]): void {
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
          // Ignore cleanup errors
        }
      }
    };
  }

  private clearTimer(handle: number | null): void {
    if (handle === null) return;
    if (typeof window !== 'undefined') {
      window.clearTimeout(handle);
    } else {
      clearTimeout(handle);
    }
  }

  private releaseHtmlAudio(audio: HTMLAudioElement): void {
    try {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.src = '';
      audio.load?.();
    } catch {
      // Ignore detached HTMLAudioElement teardown errors
    }
  }

  private stopActiveVoice(): void {
    this.clearTimer(this.htmlVoiceCapTimer);
    this.htmlVoiceCapTimer = null;

    if (this.activeVoiceSource) {
      const src = this.activeVoiceSource;
      const gain = this.activeVoiceGain;
      this.activeVoiceSource = null;
      this.activeVoiceGain = null;
      try {
        src.onended = null;
        src.stop(0);
      } catch {
        // Ignore already-stopped errors
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      if (gain) {
        try {
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    }

    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.onended = null;
        this.activeHtmlAudio.onerror = null;
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // Ignore teardown errors
      }
      this.activeHtmlAudio = null;
    }
  }

  private clearActivePlayback(unduckMusic = true): void {
    this.sessionId += 1;
    this.clearTimer(this.duckMinTimer);
    this.clearTimer(this.duckSafetyTimer);
    this.duckMinTimer = null;
    this.duckSafetyTimer = null;
    this.sfxWindowDone = true;
    this.voiceAudioDone = true;
    this.sfxVoiceDucked = false;

    this.stopActiveVoice();

    const sources = Array.from(this.activeSources);
    this.activeSources.clear();
    for (const source of sources) {
      try {
        source.onended = null;
        source.stop(0);
      } catch {
        // Ignore already-stopped errors
      }
      try {
        source.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    if (unduckMusic) {
      emoteMusicService.setDucked(false, 'voice_line');
    }
  }

  private maybeReleaseDuck(session: number): void {
    if (session !== this.sessionId) return;
    if (this.sfxWindowDone && this.voiceAudioDone) {
      this.clearTimer(this.duckMinTimer);
      this.clearTimer(this.duckSafetyTimer);
      this.duckMinTimer = null;
      this.duckSafetyTimer = null;
      emoteMusicService.setDucked(false, 'voice_line');
    }
  }

  private async loadDecodedVoice(
    ctx: AudioContext,
    emoteId: AuraEmoteId,
    voiceUrl: string
  ): Promise<DecodedVoiceClip | null> {
    const cached = this.voiceBufferCache.get(emoteId);
    if (cached) {
      this.voiceBufferCache.delete(emoteId);
      this.voiceBufferCache.set(emoteId, cached);
      return cached;
    }

    const existingInflight = this.voiceLoadInflight.get(emoteId);
    if (existingInflight) return existingInflight;

    if (typeof fetch !== 'function') return null;

    const promise = (async (): Promise<DecodedVoiceClip | null> => {
      try {
        const res = await fetch(withCacheBuster(voiceUrl), { cache: 'no-cache' });
        if (!res.ok) {
          this.lastError = `HTTP ${res.status} for ${voiceUrl}`;
          return null;
        }
        const arrayBuffer = await res.arrayBuffer();
        if (this.ctx !== ctx || (ctx.state as AudioContextState) === 'closed') return null;
        const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        if (this.ctx !== ctx || (ctx.state as AudioContextState) === 'closed') return null;
        const clip: DecodedVoiceClip = {
          buffer,
          normGain: computeBufferNormalizationGain(buffer),
        };
        this.voiceBufferCache.delete(emoteId);
        this.voiceBufferCache.set(emoteId, clip);
        if (this.voiceBufferCache.size > MAX_VOICE_BUFFER_CACHE) {
          for (const oldestKey of this.voiceBufferCache.keys()) {
            if (this.voiceBufferCache.size <= MAX_VOICE_BUFFER_CACHE) break;
            if (oldestKey === emoteId || oldestKey === this.activeEmoteId) continue;
            this.voiceBufferCache.delete(oldestKey);
          }
        }
        return clip;
      } catch {
        return null;
      } finally {
        this.voiceLoadInflight.delete(emoteId);
      }
    })();

    this.voiceLoadInflight.set(emoteId, promise);
    return promise;
  }

  private playDecodedVoiceBuffer(
    ctx: AudioContext,
    clip: DecodedVoiceClip,
    activeSession: number
  ): boolean {
    if (!this.voiceCompressor || activeSession !== this.sessionId) return false;

    const rawDuration = clip.buffer.duration;
    if (!Number.isFinite(rawDuration) || rawDuration <= 0.02) {
      return false;
    }

    const isCapped = rawDuration > VOICE_MAX_DURATION_SEC;
    const playDuration = Math.min(rawDuration, VOICE_MAX_DURATION_SEC);
    const startTime = ctx.currentTime + 0.015;
    const endTime = startTime + playDuration;

    const source = ctx.createBufferSource();
    source.buffer = clip.buffer;

    const clipGain = ctx.createGain();
    const targetGain = clip.normGain;
    const fadeIn = Math.min(VOICE_FADEIN_SEC, playDuration * 0.15);

    clipGain.gain.setValueAtTime(0.0001, startTime);
    clipGain.gain.linearRampToValueAtTime(targetGain, startTime + fadeIn);

    if (isCapped) {
      const fadeOutDur = Math.min(VOICE_FADEOUT_SEC, Math.max(0.12, playDuration * 0.25));
      const fadeOutStart = Math.max(startTime + fadeIn, endTime - fadeOutDur);
      clipGain.gain.setValueAtTime(targetGain, fadeOutStart);
      clipGain.gain.exponentialRampToValueAtTime(0.0001, endTime);
    } else {
      // Let the full decoded voice buffer play naturally to onended with zero early fade-out
      clipGain.gain.setValueAtTime(targetGain, startTime + fadeIn);
    }

    source.connect(clipGain);
    clipGain.connect(this.voiceCompressor);

    this.activeVoiceSource = source;
    this.activeVoiceGain = clipGain;
    this.decodedDurationSec = rawDuration;
    this.startedAtMs = Date.now();

    source.onended = () => {
      if (this.activeVoiceSource === source) {
        this.activeVoiceSource = null;
        this.activeVoiceGain = null;
      }
      try {
        source.disconnect();
      } catch {
        // Ignore cleanup errors
      }
      try {
        clipGain.disconnect();
      } catch {
        // Ignore cleanup errors
      }
      if (activeSession !== this.sessionId) return;
      this.completedCount += 1;
      this.lastCompletedEmoteId = this.activeEmoteId;
      this.voiceAudioDone = true;
      this.maybeReleaseDuck(activeSession);
    };

    if (isCapped) {
      source.start(startTime, 0, playDuration + 0.02);
    } else {
      source.start(startTime);
    }
    return true;
  }

  private async playHtmlAudioFallback(
    emoteId: AuraEmoteId,
    voiceUrl: string,
    activeSession: number
  ): Promise<boolean> {
    if (typeof Audio === 'undefined') return false;
    try {
      let audio = this.audioCache.get(emoteId);
      if (audio) {
        this.audioCache.delete(emoteId);
        this.audioCache.set(emoteId, audio);
      } else {
        audio = new Audio(withCacheBuster(voiceUrl));
        audio.preload = 'auto';
        this.audioCache.set(emoteId, audio);
        if (this.audioCache.size > MAX_VOICE_HTML_AUDIO_CACHE) {
          for (const [oldestKey, oldestAudio] of this.audioCache.entries()) {
            if (this.audioCache.size <= MAX_VOICE_HTML_AUDIO_CACHE) break;
            if (oldestKey === emoteId || oldestAudio === this.activeHtmlAudio) continue;
            this.audioCache.delete(oldestKey);
            this.releaseHtmlAudio(oldestAudio);
          }
        }
      }
      audio.currentTime = 0;
      audio.volume = this.computeVoiceGain();
      this.activeHtmlAudio = audio;

      const finishVoice = () => {
        if (activeSession !== this.sessionId) return;
        this.clearTimer(this.htmlVoiceCapTimer);
        this.htmlVoiceCapTimer = null;
        this.voiceAudioDone = true;
        this.maybeReleaseDuck(activeSession);
      };
      audio.onended = finishVoice;
      audio.onerror = finishVoice;

      const setTimeoutFn = typeof window !== 'undefined' ? window.setTimeout : setTimeout;
      this.htmlVoiceCapTimer = setTimeoutFn(() => {
        if (activeSession !== this.sessionId) return;
        this.stopActiveVoice();
        this.voiceAudioDone = true;
        this.maybeReleaseDuck(activeSession);
      }, Math.round(VOICE_MAX_DURATION_SEC * 1000)) as unknown as number;

      await audio.play();
      if (activeSession !== this.sessionId) {
        this.stopActiveVoice();
        return false;
      }
      return true;
    } catch {
      this.stopActiveVoice();
      return false;
    }
  }

  isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  setVoiceEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.voiceEnabled === next) return;
    this.voiceEnabled = next;
    persistVoiceEnabled(next);

    if (!next) {
      this.stopActiveVoice();
      if (this.sfxVoiceDucked) {
        this.sfxVoiceDucked = false;
        this.applyMasterVolume();
      }
      if (!this.voiceAudioDone) {
        this.voiceAudioDone = true;
        this.maybeReleaseDuck(this.sessionId);
      }
    }

    this.listeners.forEach((listener) => {
      try {
        listener(next);
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  subscribe(listener: VoiceEnabledListener): () => void {
    this.ensureVolumeSubscription();
    this.listeners.add(listener);
    try {
      listener(this.voiceEnabled);
    } catch {
      // Isolate subscriber errors
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  stop(): void {
    this.clearActivePlayback(true);
  }

  dispose(): void {
    this.clearActivePlayback(true);
    this.voiceBufferCache.clear();
    this.voiceLoadInflight.clear();
    this.audioCache.forEach((audio) => this.releaseHtmlAudio(audio));
    this.audioCache.clear();
    if (this.unsubscribeVolume) {
      this.unsubscribeVolume();
      this.unsubscribeVolume = null;
    }
    this.listeners.clear();
    this.noiseBuffer = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.sfxGain = null;
    this.voiceCompressor = null;
    this.voiceGain = null;
  }

  async playSignatureEmote(
    emoteId: AuraEmoteId,
    opts?: { duckMusic?: boolean }
  ): Promise<void> {
    this.ensureVolumeSubscription();

    const nowMs = Date.now();
    if (
      this.lastTriggerEmoteId === emoteId &&
      nowMs - this.lastTriggerAtMs < SAME_EMOTE_MICRO_DEDUP_MS &&
      !this.voiceAudioDone
    ) {
      return;
    }

    this.clearActivePlayback(false);

    const spec = CHARACTER_SIGNATURE_META[emoteId];
    if (!spec) {
      this.activeEmoteId = null;
      emoteMusicService.setDucked(false, 'voice_line');
      return;
    }

    this.activeEmoteId = emoteId;
    this.lastTriggerEmoteId = emoteId;
    this.lastTriggerAtMs = nowMs;
    this.triggerCount += 1;
    this.decodedDurationSec = 0;
    this.lastError = null;

    const activeSession = this.sessionId;
    const minDuckMs = SFX_DUCK_MIN_MS[spec.sfxProfile] ?? 1500;
    const setTimeoutFn = typeof window !== 'undefined' ? window.setTimeout : setTimeout;
    const hasRealAnimeVoice = REAL_ANIME_VOICE_EMOTES.has(emoteId);
    const canPlayVoice =
      this.voiceEnabled && (typeof fetch === 'function' || typeof Audio !== 'undefined');

    // Dial back synthetic SFX gain to 0.26 when a real anime voice clip will play
    this.sfxVoiceDucked = canPlayVoice && hasRealAnimeVoice;
    this.sfxWindowDone = false;
    this.voiceAudioDone = !canPlayVoice;
    if (opts?.duckMusic !== false) {
      emoteMusicService.setDucked(true, 'voice_line');
    }

    this.duckMinTimer = setTimeoutFn(() => {
      if (activeSession !== this.sessionId) return;
      this.sfxWindowDone = true;
      this.maybeReleaseDuck(activeSession);
    }, minDuckMs) as unknown as number;

    // Hard safety cap so music never stays ducked if network/audio stalls
    this.duckSafetyTimer = setTimeoutFn(() => {
      if (activeSession !== this.sessionId) return;
      this.sfxWindowDone = true;
      this.voiceAudioDone = true;
      this.maybeReleaseDuck(activeSession);
    }, 16500) as unknown as number;

    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    // 1. Trigger layered Web Audio SFX stinger immediately (attenuated to 0.42 for real anime clips)
    if (this.volume > 0.001 && ctx && this.sfxGain) {
      this.applyMasterVolume(true);
      this.playSfxProfile(ctx, this.sfxGain, spec.sfxProfile, ctx.currentTime + 0.01);
    }

    // 2. Decode & play voice line MP3 through DynamicsCompressorNode + normalized gain stage (12.5s cap)
    if (canPlayVoice) {
      let played = false;
      if (ctx && this.voiceCompressor && this.voiceGain) {
        const clip = await this.loadDecodedVoice(ctx, emoteId, spec.voiceUrl);
        if (activeSession !== this.sessionId || !this.voiceEnabled) return;
        if (clip) {
          if (ctx.state === 'suspended') {
            try {
              await ctx.resume();
            } catch {
              // Ignore autoplay restriction errors
            }
          }
          if (activeSession !== this.sessionId || !this.voiceEnabled) return;
          this.applyMasterVolume();
          played = this.playDecodedVoiceBuffer(ctx, clip, activeSession);
        }
      }

      if (!played && activeSession === this.sessionId && this.voiceEnabled) {
        played = await this.playHtmlAudioFallback(emoteId, spec.voiceUrl, activeSession);
      }

      if (!played && activeSession === this.sessionId) {
        // Restore full SFX gain if voice clip could not play
        if (this.sfxVoiceDucked) {
          this.sfxVoiceDucked = false;
          this.applyMasterVolume();
        }
        this.voiceAudioDone = true;
        this.maybeReleaseDuck(activeSession);
      }
    }
  }

  // ==========================================================================
  // Web Audio Synthesis Primitives & 23 Layered Signature SFX Profiles
  // ==========================================================================

  private toneSweep(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      type: OscillatorType;
      startHz: number;
      endHz?: number;
      startTime: number;
      durationSec: number;
      gain: number;
      attackSec?: number;
      filterType?: BiquadFilterType;
      filterStartHz?: number;
      filterEndHz?: number;
      filterQ?: number;
      detuneCents?: number;
    }
  ): void {
    const dur = Math.max(0.03, opts.durationSec);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const aux: AudioNode[] = [env];

    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(20, opts.startHz), opts.startTime);
    if (opts.endHz !== undefined && Math.abs(opts.endHz - opts.startHz) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endHz), opts.startTime + dur);
    }
    if (opts.detuneCents) {
      osc.detune.setValueAtTime(opts.detuneCents, opts.startTime);
    }

    const attack = Math.min(dur * 0.45, opts.attackSec ?? 0.01);
    env.gain.setValueAtTime(0.0001, opts.startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), opts.startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + dur);

    if (opts.filterType) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType;
      filter.frequency.setValueAtTime(opts.filterStartHz ?? 1800, opts.startTime);
      if (opts.filterEndHz !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, opts.filterEndHz),
          opts.startTime + dur
        );
      }
      filter.Q.setValueAtTime(opts.filterQ ?? 1, opts.startTime);
      aux.push(filter);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(dest);
    this.registerSource(osc, aux);
    osc.start(opts.startTime);
    osc.stop(opts.startTime + dur + 0.02);
  }

  private noiseSweep(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      startTime: number;
      durationSec: number;
      gain: number;
      filterType: BiquadFilterType;
      filterStartHz: number;
      filterEndHz?: number;
      filterQ?: number;
      attackSec?: number;
    }
  ): void {
    const dur = Math.max(0.025, opts.durationSec);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(Math.max(40, opts.filterStartHz), opts.startTime);
    if (opts.filterEndHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.filterEndHz),
        opts.startTime + dur
      );
    }
    filter.Q.setValueAtTime(opts.filterQ ?? 1, opts.startTime);

    const env = ctx.createGain();
    const attack = Math.min(dur * 0.4, opts.attackSec ?? 0.008);
    env.gain.setValueAtTime(0.0001, opts.startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), opts.startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    this.registerSource(src, [filter, env]);
    src.start(opts.startTime);
    src.stop(opts.startTime + dur + 0.02);
  }

  private playChord(
    ctx: AudioContext,
    dest: AudioNode,
    freqs: readonly number[],
    startTime: number,
    durationSec: number,
    gain: number,
    type: OscillatorType = 'triangle',
    staggerSec = 0
  ): void {
    freqs.forEach((freq, idx) => {
      this.toneSweep(ctx, dest, {
        type,
        startHz: freq,
        startTime: startTime + idx * staggerSec,
        durationSec,
        gain,
        attackSec: 0.015,
      });
    });
  }

  private playSfxProfile(
    ctx: AudioContext,
    dest: AudioNode,
    profile: SignatureSfxProfile,
    t: number
  ): void {
    switch (profile) {
      case 'time_stop': {
        // Za Warudo: sharp metallic warp + heavy descending sub-bass wub + decelerating clock ticks
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 1580,
          endHz: 62,
          startTime: t,
          durationSec: 0.72,
          gain: 0.24,
          attackSec: 0.008,
          filterType: 'lowpass',
          filterStartHz: 4200,
          filterEndHz: 260,
          filterQ: 4.5,
        });
        this.toneSweep(ctx, dest, {
          type: 'square',
          startHz: 1180,
          endHz: 48,
          startTime: t,
          durationSec: 0.72,
          gain: 0.14,
          detuneCents: 14,
          filterType: 'bandpass',
          filterStartHz: 1900,
          filterEndHz: 180,
          filterQ: 2.2,
        });
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 145,
          endHz: 31,
          startTime: t + 0.04,
          durationSec: 0.92,
          gain: 0.56,
          attackSec: 0.015,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t,
          durationSec: 0.65,
          gain: 0.28,
          filterType: 'bandpass',
          filterStartHz: 3600,
          filterEndHz: 140,
          filterQ: 1.6,
        });
        // Frozen time clock ticks slowing to a halt
        [0.72, 0.91, 1.15, 1.46].forEach((offset, idx) => {
          const tickGain = 0.22 - idx * 0.035;
          this.toneSweep(ctx, dest, {
            type: 'triangle',
            startHz: idx % 2 === 0 ? 2450 : 1920,
            endHz: 1100,
            startTime: t + offset,
            durationSec: 0.055,
            gain: tickGain,
            attackSec: 0.002,
          });
          this.noiseSweep(ctx, dest, {
            startTime: t + offset,
            durationSec: 0.03,
            gain: tickGain * 0.6,
            filterType: 'highpass',
            filterStartHz: 4500,
          });
        });
        break;
      }

      case 'clock_gun': {
        // Kurumi: gothic cathedral bell + clock gears + crisp flintlock gunshot
        [220, 329.63, 440, 554.37, 880].forEach((freq, idx) => {
          this.toneSweep(ctx, dest, {
            type: idx < 2 ? 'triangle' : 'sine',
            startHz: freq,
            startTime: t,
            durationSec: 1.35 - idx * 0.12,
            gain: 0.15 / (1 + idx * 0.25),
            attackSec: 0.006,
          });
        });
        [0.06, 0.18, 0.3].forEach((offset) => {
          this.toneSweep(ctx, dest, {
            type: 'square',
            startHz: 1850,
            endHz: 950,
            startTime: t + offset,
            durationSec: 0.04,
            gain: 0.12,
            attackSec: 0.002,
          });
        });
        // Flintlock musket shot
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.38,
          durationSec: 0.28,
          gain: 0.44,
          filterType: 'bandpass',
          filterStartHz: 2600,
          filterEndHz: 520,
          filterQ: 0.9,
          attackSec: 0.002,
        });
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 210,
          endHz: 44,
          startTime: t + 0.38,
          durationSec: 0.24,
          gain: 0.45,
          attackSec: 0.003,
        });
        break;
      }

      case 'void_purple': {
        // Gojo: converging Red + Blue orbits -> Hollow Purple void singularity
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 311.13,
          endHz: 622.25,
          startTime: t,
          durationSec: 0.42,
          gain: 0.22,
          attackSec: 0.04,
        });
        this.toneSweep(ctx, dest, {
          type: 'triangle',
          startHz: 933.37,
          endHz: 622.25,
          startTime: t,
          durationSec: 0.42,
          gain: 0.18,
          attackSec: 0.04,
        });
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 110,
          endHz: 29,
          startTime: t + 0.42,
          durationSec: 0.95,
          gain: 0.52,
          attackSec: 0.015,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.4,
          durationSec: 0.85,
          gain: 0.26,
          filterType: 'bandpass',
          filterStartHz: 2200,
          filterEndHz: 320,
          filterQ: 2.8,
        });
        this.playChord(ctx, dest, [622.25, 932.33, 1244.51], t + 0.44, 0.85, 0.12, 'sine');
        break;
      }

      case 'shadow_arise': {
        // Sung Jin-Woo: abyssal shadow rumble + dark choir fifth + rising shadow embers
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 55,
          endHz: 41.2,
          startTime: t,
          durationSec: 1.25,
          gain: 0.34,
          attackSec: 0.08,
          filterType: 'lowpass',
          filterStartHz: 280,
          filterEndHz: 160,
        });
        this.playChord(ctx, dest, [110, 164.81, 220, 261.63], t + 0.08, 1.1, 0.11, 'sawtooth');
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.15,
          durationSec: 0.9,
          gain: 0.22,
          filterType: 'bandpass',
          filterStartHz: 180,
          filterEndHz: 2200,
          filterQ: 2.0,
          attackSec: 0.12,
        });
        break;
      }

      case 'beam_charge': {
        // Piccolo: spiraling ki charge -> piercing Makankosappo laser beam
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 240,
          endHz: 1760,
          startTime: t,
          durationSec: 0.48,
          gain: 0.2,
          attackSec: 0.04,
          filterType: 'bandpass',
          filterStartHz: 480,
          filterEndHz: 3200,
          filterQ: 3.4,
        });
        this.toneSweep(ctx, dest, {
          type: 'square',
          startHz: 1980,
          endHz: 360,
          startTime: t + 0.48,
          durationSec: 0.72,
          gain: 0.24,
          attackSec: 0.005,
          filterType: 'lowpass',
          filterStartHz: 4800,
          filterEndHz: 680,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.48,
          durationSec: 0.65,
          gain: 0.34,
          filterType: 'bandpass',
          filterStartHz: 3400,
          filterEndHz: 600,
          filterQ: 1.2,
        });
        break;
      }

      case 'susanoo_flame': {
        // Uchiha: Mangekyou Sharingan spin ring + roaring Amaterasu crimson flames
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 1480,
          endHz: 1975,
          startTime: t,
          durationSec: 0.35,
          gain: 0.2,
          attackSec: 0.008,
        });
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 146.83,
          endHz: 73.42,
          startTime: t + 0.18,
          durationSec: 0.9,
          gain: 0.28,
          filterType: 'lowpass',
          filterStartHz: 1200,
          filterEndHz: 240,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.2,
          durationSec: 0.95,
          gain: 0.34,
          filterType: 'bandpass',
          filterStartHz: 650,
          filterEndHz: 1850,
          filterQ: 1.1,
          attackSec: 0.06,
        });
        break;
      }

      case 'beast_lightning': {
        // Gohan Beast: power surge roar + crackling electric snaps + silver cannon burst
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 130,
          endHz: 920,
          startTime: t,
          durationSec: 0.46,
          gain: 0.24,
          filterType: 'lowpass',
          filterStartHz: 600,
          filterEndHz: 3800,
        });
        [0.14, 0.28, 0.44].forEach((offset) => {
          this.noiseSweep(ctx, dest, {
            startTime: t + offset,
            durationSec: 0.09,
            gain: 0.32,
            filterType: 'highpass',
            filterStartHz: 2800,
            filterQ: 2.5,
            attackSec: 0.002,
          });
        });
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 180,
          endHz: 42,
          startTime: t + 0.46,
          durationSec: 0.6,
          gain: 0.44,
        });
        break;
      }

      case 'bat_swarm': {
        // Batman: fluttering wing swarm + dark Gotham low brass impact + batarang whoosh
        [0.02, 0.09, 0.16, 0.24, 0.33].forEach((offset, idx) => {
          this.noiseSweep(ctx, dest, {
            startTime: t + offset,
            durationSec: 0.12,
            gain: 0.18 + idx * 0.02,
            filterType: 'bandpass',
            filterStartHz: 1100 + idx * 180,
            filterEndHz: 450,
            filterQ: 2.4,
          });
        });
        this.playChord(ctx, dest, [65.41, 98.0, 155.56, 196.0], t + 0.22, 0.95, 0.2, 'sawtooth');
        this.toneSweep(ctx, dest, {
          type: 'triangle',
          startHz: 1650,
          endHz: 380,
          startTime: t + 0.42,
          durationSec: 0.22,
          gain: 0.18,
        });
        break;
      }

      case 'coffin_shatter': {
        // Aizen: obsidian gravity walls closing + Kido resonance + black coffin shatter
        [0.0, 0.18, 0.36].forEach((offset, idx) => {
          this.toneSweep(ctx, dest, {
            type: 'sine',
            startHz: 120 - idx * 12,
            endHz: 36,
            startTime: t + offset,
            durationSec: 0.28,
            gain: 0.38,
            attackSec: 0.004,
          });
        });
        this.playChord(ctx, dest, [293.66, 440, 554.37], t + 0.15, 0.9, 0.12, 'sine');
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.72,
          durationSec: 0.42,
          gain: 0.36,
          filterType: 'highpass',
          filterStartHz: 2400,
          attackSec: 0.002,
        });
        this.playChord(ctx, dest, [1760, 2217.46, 2637.02], t + 0.73, 0.35, 0.12, 'triangle', 0.02);
        break;
      }

      case 'explosion': {
        // Megumin: arcane rune charge -> dramatic beat -> colossal Explosion shockwave
        [392, 466.16, 587.33, 783.99, 932.33].forEach((freq, idx) => {
          this.toneSweep(ctx, dest, {
            type: 'triangle',
            startHz: freq,
            startTime: t + idx * 0.08,
            durationSec: 0.22,
            gain: 0.15,
            attackSec: 0.005,
          });
        });
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 220,
          endHz: 1120,
          startTime: t + 0.06,
          durationSec: 0.42,
          gain: 0.18,
          filterType: 'bandpass',
          filterStartHz: 500,
          filterEndHz: 2800,
        });
        // Detonation boom
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 135,
          endHz: 25,
          startTime: t + 0.56,
          durationSec: 1.25,
          gain: 0.62,
          attackSec: 0.008,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.56,
          durationSec: 1.35,
          gain: 0.48,
          filterType: 'lowpass',
          filterStartHz: 3200,
          filterEndHz: 190,
          attackSec: 0.005,
        });
        break;
      }

      case 'electro_slash': {
        // Raiden: electric hum + razor katana flash + thunderclap dimensional slash
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 2400,
          endHz: 5400,
          startTime: t + 0.05,
          durationSec: 0.18,
          gain: 0.16,
          attackSec: 0.004,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.24,
          durationSec: 0.16,
          gain: 0.36,
          filterType: 'highpass',
          filterStartHz: 3200,
          attackSec: 0.002,
        });
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 310,
          endHz: 46,
          startTime: t + 0.3,
          durationSec: 0.78,
          gain: 0.42,
          filterType: 'lowpass',
          filterStartHz: 2200,
          filterEndHz: 180,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.3,
          durationSec: 0.85,
          gain: 0.36,
          filterType: 'lowpass',
          filterStartHz: 2800,
          filterEndHz: 220,
        });
        break;
      }

      case 'excalibur_beam': {
        // Saber: radiant golden brass chord + surging Avalon wind + Excalibur light beam
        this.playChord(ctx, dest, [293.66, 440, 587.33, 739.99, 880], t, 1.15, 0.14, 'sawtooth', 0.03);
        this.toneSweep(ctx, dest, {
          type: 'triangle',
          startHz: 293.66,
          endHz: 1174.66,
          startTime: t + 0.28,
          durationSec: 0.85,
          gain: 0.22,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.28,
          durationSec: 0.95,
          gain: 0.3,
          filterType: 'bandpass',
          filterStartHz: 700,
          filterEndHz: 2800,
          filterQ: 1.4,
        });
        break;
      }

      case 'bang_shot': {
        // Makima: eerie tension -> razor-crisp gunshot crack + low sub punch
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 55,
          startTime: t,
          durationSec: 0.12,
          gain: 0.14,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.12,
          durationSec: 0.26,
          gain: 0.52,
          filterType: 'bandpass',
          filterStartHz: 3200,
          filterEndHz: 480,
          filterQ: 0.8,
          attackSec: 0.001,
        });
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 240,
          endHz: 40,
          startTime: t + 0.12,
          durationSec: 0.24,
          gain: 0.5,
          attackSec: 0.002,
        });
        break;
      }

      case 'slime_vortex': {
        // Rimuru: bubbly slime pops + aqua vortex whoosh
        [0, 0.09, 0.18, 0.28].forEach((offset, idx) => {
          const base = 360 + idx * 140;
          this.toneSweep(ctx, dest, {
            type: 'sine',
            startHz: base * 0.72,
            endHz: base * 1.45,
            startTime: t + offset,
            durationSec: 0.13,
            gain: 0.24,
            attackSec: 0.006,
          });
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.22,
          durationSec: 0.62,
          gain: 0.2,
          filterType: 'bandpass',
          filterStartHz: 500,
          filterEndHz: 2400,
          filterQ: 3.0,
        });
        break;
      }

      case 'blood_flame': {
        // Nezuko: snappy ignition + crimson blood-flame bloom + warm triad
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.06,
          durationSec: 0.72,
          gain: 0.32,
          filterType: 'bandpass',
          filterStartHz: 480,
          filterEndHz: 2100,
          filterQ: 1.3,
        });
        this.playChord(ctx, dest, [587.33, 698.46, 880, 1174.66], t + 0.1, 0.65, 0.14, 'triangle', 0.05);
        break;
      }

      case 'oni_ice': {
        // Rem: chain swing + sparkling frost crystal chimes
        this.noiseSweep(ctx, dest, {
          startTime: t,
          durationSec: 0.28,
          gain: 0.22,
          filterType: 'bandpass',
          filterStartHz: 900,
          filterEndHz: 2600,
          filterQ: 1.8,
        });
        this.playChord(ctx, dest, [1174.66, 1567.98, 2093.0, 2637.02], t + 0.18, 0.85, 0.13, 'sine', 0.045);
        break;
      }

      case 'darling_petal': {
        // Zero Two: warm electro swell + Abmaj7 chime
        this.toneSweep(ctx, dest, {
          type: 'sawtooth',
          startHz: 260,
          endHz: 1040,
          startTime: t,
          durationSec: 0.38,
          gain: 0.18,
          filterType: 'lowpass',
          filterStartHz: 800,
          filterEndHz: 3400,
        });
        this.playChord(ctx, dest, [415.3, 523.25, 622.25, 783.99], t + 0.25, 0.75, 0.14, 'triangle', 0.04);
        break;
      }

      case 'idol_stage': {
        // Hatsune Miku: bright Vocaloid stage fanfare + sparkle arpeggio
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
          this.toneSweep(ctx, dest, {
            type: 'square',
            startHz: freq,
            startTime: t + idx * 0.065,
            durationSec: 0.26,
            gain: 0.13,
            filterType: 'lowpass',
            filterStartHz: 4200,
          });
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.34,
          durationSec: 0.25,
          gain: 0.16,
          filterType: 'highpass',
          filterStartHz: 3500,
        });
        break;
      }

      case 'thorn_slash': {
        // Yor: triple stiletto slash arcs + steel ring
        [0.04, 0.18, 0.34].forEach((offset, idx) => {
          this.noiseSweep(ctx, dest, {
            startTime: t + offset,
            durationSec: 0.13,
            gain: 0.32,
            filterType: 'bandpass',
            filterStartHz: 2800 + idx * 500,
            filterEndHz: 900,
            filterQ: 2.2,
            attackSec: 0.002,
          });
          this.toneSweep(ctx, dest, {
            type: 'sine',
            startHz: 2200 + idx * 320,
            endHz: 1400,
            startTime: t + offset,
            durationSec: 0.16,
            gain: 0.14,
            attackSec: 0.002,
          });
        });
        break;
      }

      case 'zoltraak_beam': {
        // Frieren: crystalline magic array chimes + clean Zoltraak mana beam
        this.playChord(ctx, dest, [783.99, 987.77, 1318.51], t, 0.48, 0.13, 'sine', 0.07);
        this.toneSweep(ctx, dest, {
          type: 'sine',
          startHz: 987.77,
          endHz: 493.88,
          startTime: t + 0.28,
          durationSec: 0.72,
          gain: 0.22,
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.28,
          durationSec: 0.68,
          gain: 0.2,
          filterType: 'bandpass',
          filterStartHz: 1800,
          filterEndHz: 850,
          filterQ: 2.4,
        });
        break;
      }

      case 'rapier_flash': {
        // Asuna: 5-hit rapid Lambent Light rapier combo
        [0.03, 0.1, 0.17, 0.24, 0.34].forEach((offset, idx) => {
          this.toneSweep(ctx, dest, {
            type: 'triangle',
            startHz: 1650 + idx * 240,
            endHz: 920 + idx * 140,
            startTime: t + offset,
            durationSec: 0.12,
            gain: 0.18,
            attackSec: 0.002,
          });
          this.noiseSweep(ctx, dest, {
            startTime: t + offset,
            durationSec: 0.07,
            gain: 0.22,
            filterType: 'highpass',
            filterStartHz: 3200,
          });
        });
        break;
      }

      case 'spirit_butterfly': {
        // Hu Tao: playful spooky marimba motif + flame butterfly whoosh
        [659.25, 783.99, 880, 1318.51].forEach((freq, idx) => {
          this.toneSweep(ctx, dest, {
            type: 'sine',
            startHz: freq,
            startTime: t + idx * 0.09,
            durationSec: 0.24,
            gain: 0.18,
            attackSec: 0.004,
          });
        });
        this.noiseSweep(ctx, dest, {
          startTime: t + 0.25,
          durationSec: 0.5,
          gain: 0.2,
          filterType: 'bandpass',
          filterStartHz: 600,
          filterEndHz: 1900,
          filterQ: 1.8,
        });
        break;
      }

      case 'paladin_star':
      default: {
        // Astolfo: upbeat paladin horn fanfare + star chimes
        [349.23, 440, 523.25, 698.46, 880].forEach((freq, idx) => {
          this.toneSweep(ctx, dest, {
            type: 'triangle',
            startHz: freq,
            startTime: t + idx * 0.07,
            durationSec: 0.32,
            gain: 0.16,
            attackSec: 0.006,
          });
        });
        this.playChord(ctx, dest, [1046.5, 1318.51, 1567.98], t + 0.35, 0.55, 0.11, 'sine', 0.03);
        break;
      }
    }
  }
}

export const emoteVoiceService: EmoteVoiceServiceApi = new EmoteVoiceService();
export default emoteVoiceService;
