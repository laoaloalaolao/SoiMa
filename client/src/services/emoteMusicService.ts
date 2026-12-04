import type { AuraEmoteId, EmoteMusicTrackId } from '../types/game';
import { soundService } from './soundService';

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
  setVolume(v: number): void;
  setDucked(ducked: boolean): void;
  dispose(): void;
}

export type EmoteMusicSnapshotListener = (snapshot: EmoteMusicSnapshot) => void;

const MUSIC_BASE_GAIN = 0.42;
const DUCK_MULTIPLIER = 0.35;
const SCHEDULER_INTERVAL_MS = 50;
const LOOKAHEAD_SEC = 0.15;
const TOTAL_LOOP_STEPS = 64; // 4 bars * 16th notes

const SWAGNESS_BPM = 128;
const SWAGNESS_STEP_SEC = 60 / SWAGNESS_BPM / 4;

const HEARTBURN_BPM = 92;
const HEARTBURN_STEP_SEC = 60 / HEARTBURN_BPM / 4;

// Swagness (128 BPM, F minor phonk/trap loop)
const SWAGNESS_BASS_ROOTS = [43.65, 34.65, 38.89, 32.70] as const; // F1, Db1, Eb1, C1
const SWAGNESS_LEAD_STEPS: Record<number, number> = {
  // Bar 1
  0: 349.23,  // F4
  2: 415.30,  // Ab4
  3: 523.25,  // C5
  6: 415.30,  // Ab4
  8: 349.23,  // F4
  10: 523.25, // C5
  12: 554.37, // Db5
  14: 523.25, // C5
  // Bar 2
  16: 554.37, // Db5
  18: 523.25, // C5
  19: 415.30, // Ab4
  22: 349.23, // F4
  24: 415.30, // Ab4
  26: 523.25, // C5
  28: 466.16, // Bb4
  30: 415.30, // Ab4
  // Bar 3
  32: 622.25, // Eb5
  34: 523.25, // C5
  35: 466.16, // Bb4
  38: 415.30, // Ab4
  40: 392.00, // G4
  42: 415.30, // Ab4
  44: 466.16, // Bb4
  46: 523.25, // C5
  // Bar 4
  48: 523.25, // C5
  50: 415.30, // Ab4
  52: 392.00, // G4
  54: 329.63, // E4
  56: 349.23, // F4
  58: 415.30, // Ab4
  60: 523.25, // C5
  62: 698.46, // F5
};

// Heartburn Slowed (92 BPM, C# major / A# minor synthwave)
const HEARTBURN_CHORDS: ReadonlyArray<readonly [number, number, number, number]> = [
  [233.08, 277.18, 349.23, 415.30], // A#m7: Bb3, Db4, F4, Ab4
  [185.00, 277.18, 349.23, 466.16], // F#maj7: Gb3, Db4, F4, Bb4
  [207.65, 261.63, 277.18, 349.23], // C#maj7: Ab3, C4, Db4, F4
  [207.65, 261.63, 311.13, 349.23], // G#6: Ab3, C4, Eb4, F4
];
const HEARTBURN_BASS_ROOTS = [58.27, 46.25, 69.30, 51.91] as const; // Bb1, Gb1, Db2, Ab1
const HEARTBURN_BELL_STEPS: Record<number, number> = {
  // Bar 1
  0: 698.46,  // F5
  4: 554.37,  // Db5
  8: 466.16,  // Bb4
  12: 415.30, // Ab4
  // Bar 2
  16: 698.46, // F5
  20: 554.37, // Db5
  24: 466.16, // Bb4
  28: 369.99, // Gb4
  // Bar 3
  32: 698.46, // F5
  36: 523.25, // C5
  40: 415.30, // Ab4
  44: 349.23, // F4
  // Bar 4
  48: 622.25, // Eb5
  52: 523.25, // C5
  56: 415.30, // Ab4
  60: 349.23, // F4
};

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.65;
  return Math.min(1, Math.max(0, value));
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
    case 'none':
    default:
      return null;
  }
}

interface TrackOutputBus {
  dryInput: AudioNode;
  wetInput: AudioNode;
}

export class EmoteMusicService implements EmoteMusicServiceApi {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeEmoteId: AuraEmoteId = 'none';
  private activeTrackId: EmoteMusicTrackId | null = null;
  private isPlaying = false;
  private ducked = false;
  private volume: number = clampVolume(soundService.getVolume());

  private sessionId = 0;
  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

  private activeSources: Set<AudioScheduledSourceNode> = new Set();
  private trackNodes: AudioNode[] = [];
  private trackBus: TrackOutputBus | null = null;

  private listeners: Set<EmoteMusicSnapshotListener> = new Set();
  private unsubscribeVolume: (() => void) | null = null;

  constructor() {
    this.ensureVolumeSubscription();
  }

  private ensureVolumeSubscription(): void {
    if (this.unsubscribeVolume) return;
    this.volume = clampVolume(soundService.getVolume());
    this.unsubscribeVolume = soundService.onVolumeChange((nextVol) => {
      this.setVolume(nextVol);
    });
  }

  private computeTargetGain(): number {
    return MUSIC_BASE_GAIN * this.volume * (this.ducked ? DUCK_MULTIPLIER : 1);
  }

  private applyGain(immediate = false): void {
    if (!this.ctx || !this.musicGain) return;
    const target = this.computeTargetGain();
    try {
      if (immediate) {
        this.musicGain.gain.setValueAtTime(target, this.ctx.currentTime);
      } else {
        this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
      }
    } catch {
      this.musicGain.gain.value = target;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.musicGain = null;
      this.noiseBuffer = null;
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

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const sampleCount = Math.max(1024, Math.floor(ctx.sampleRate * 1.0));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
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
          // Ignore cleanup errors
        }
      }
    };
  }

  private createTrackBus(ctx: AudioContext, trackId: EmoteMusicTrackId): TrackOutputBus {
    if (!this.musicGain) {
      throw new Error('Missing musicGain');
    }

    const trackMaster = ctx.createGain();
    trackMaster.gain.value = 1;
    trackMaster.connect(this.musicGain);
    this.trackNodes.push(trackMaster);

    if (trackId === 'heartburn_slowed') {
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.85;
      dryGain.connect(trackMaster);

      const wetInput = ctx.createGain();
      wetInput.gain.value = 0.62;

      const delayA = ctx.createDelay(1.0);
      delayA.delayTime.value = 0.326; // Dotted-8th feel at 92 BPM

      const delayB = ctx.createDelay(1.0);
      delayB.delayTime.value = 0.195;

      const feedbackFilter = ctx.createBiquadFilter();
      feedbackFilter.type = 'lowpass';
      feedbackFilter.frequency.value = 1350;
      feedbackFilter.Q.value = 0.6;

      const feedbackGain = ctx.createGain();
      feedbackGain.gain.value = 0.44;

      const wetReturn = ctx.createGain();
      wetReturn.gain.value = 0.52;

      // Cavernous feedback loop + dual-tap wash
      wetInput.connect(delayA);
      wetInput.connect(delayB);

      delayA.connect(feedbackFilter);
      feedbackFilter.connect(feedbackGain);
      feedbackGain.connect(delayA);

      feedbackFilter.connect(wetReturn);
      delayB.connect(wetReturn);
      wetReturn.connect(trackMaster);

      this.trackNodes.push(
        dryGain,
        wetInput,
        delayA,
        delayB,
        feedbackFilter,
        feedbackGain,
        wetReturn
      );

      return { dryInput: dryGain, wetInput };
    }

    // Swagness: crisp punchy direct bus with subtle slap room
    const dryGain = ctx.createGain();
    dryGain.gain.value = 1;
    dryGain.connect(trackMaster);
    this.trackNodes.push(dryGain);

    return { dryInput: dryGain, wetInput: dryGain };
  }

  private clearActiveAudio(): void {
    this.sessionId += 1;
    if (this.schedulerTimer !== null) {
      if (typeof window !== 'undefined') {
        window.clearInterval(this.schedulerTimer);
      } else {
        clearInterval(this.schedulerTimer);
      }
      this.schedulerTimer = null;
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
    this.ensureVolumeSubscription();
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
    this.ensureVolumeSubscription();
    const trackId = mapEmoteToTrack(emoteId);

    // Single-track mutex: immediately tear down any active loop/nodes first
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

    this.activeEmoteId = emoteId;
    this.activeTrackId = trackId;
    this.isPlaying = true;
    this.emitSnapshot();

    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) {
      // Graceful degradation when Web Audio API is unavailable
      return;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    this.applyGain(true);

    const activeSession = this.sessionId;
    this.trackBus = this.createTrackBus(ctx, trackId);
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.03;

    const stepSec = trackId === 'swagness' ? SWAGNESS_STEP_SEC : HEARTBURN_STEP_SEC;

    const tick = () => {
      if (activeSession !== this.sessionId || !this.ctx || !this.trackBus) {
        return;
      }
      if (this.ctx.state === 'suspended') {
        // Keep time cursor aligned while suspended so resuming doesn't burst catch-up notes
        this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.02);
        return;
      }

      const horizon = this.ctx.currentTime + LOOKAHEAD_SEC;
      // Guard against runaway catch-up if tab was backgrounded
      if (this.nextStepTime < this.ctx.currentTime - 0.5) {
        this.nextStepTime = this.ctx.currentTime + 0.02;
      }

      while (this.nextStepTime < horizon) {
        if (trackId === 'swagness') {
          this.scheduleSwagnessStep(this.ctx, this.trackBus, this.currentStep, this.nextStepTime);
        } else {
          this.scheduleHeartburnStep(this.ctx, this.trackBus, this.currentStep, this.nextStepTime);
        }
        this.nextStepTime += stepSec;
        this.currentStep = (this.currentStep + 1) % TOTAL_LOOP_STEPS;
      }
    };

    tick();

    const setIntervalFn =
      typeof window !== 'undefined' ? window.setInterval : setInterval;
    this.schedulerTimer = setIntervalFn(tick, SCHEDULER_INTERVAL_MS) as unknown as number;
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

  setVolume(v: number): void {
    this.volume = clampVolume(v);
    this.applyGain(false);
  }

  setDucked(ducked: boolean): void {
    const next = Boolean(ducked);
    if (this.ducked === next) return;
    this.ducked = next;
    this.applyGain(false);
    this.emitSnapshot();
  }

  dispose(): void {
    this.clearActiveAudio();
    if (this.unsubscribeVolume) {
      this.unsubscribeVolume();
      this.unsubscribeVolume = null;
    }
    this.listeners.clear();
    this.activeEmoteId = 'none';
    this.activeTrackId = null;
    this.isPlaying = false;
    this.ducked = false;
    this.noiseBuffer = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.musicGain = null;
  }

  // ============================================================================
  // Track 1: Swagness (128 BPM Phonk / Trap Dance Loop)
  // ============================================================================

  private scheduleSwagnessStep(
    ctx: AudioContext,
    bus: TrackOutputBus,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 16);
    const barStep = step % 16;

    // 1. Punchy 808 sub kick
    const isKick =
      barStep === 0 ||
      barStep === 3 ||
      barStep === 6 ||
      barStep === 10 ||
      barStep === 12 ||
      (bar === 3 && barStep === 14);
    if (isKick) {
      this.trigger808Kick(ctx, bus.dryInput, time, barStep === 0 ? 0.56 : 0.46);
    }

    // 2. Trap snare + crisp clap on beats 2 & 4 (plus bar 2/4 ghost)
    if (barStep === 4 || barStep === 12) {
      this.triggerTrapSnare(ctx, bus.dryInput, time, 0.34);
    } else if ((bar === 1 || bar === 3) && barStep === 15) {
      this.triggerTrapSnare(ctx, bus.dryInput, time, 0.14);
    }

    // 3. 16th-note closed hi-hat groove (with open hat accent & subtle trap roll)
    const isOpenHat = barStep === 6 || barStep === 14;
    const hatAccent = barStep % 2 === 0 ? 0.13 : 0.075;
    this.triggerHiHat(
      ctx,
      bus.dryInput,
      time,
      isOpenHat ? 0.12 : hatAccent,
      isOpenHat ? 0.13 : 0.036
    );
    if (bar % 2 === 1 && barStep === 15) {
      // Quick 32nd-note trap hi-hat bounce at end of even bars
      this.triggerHiHat(ctx, bus.dryInput, time + SWAGNESS_STEP_SEC * 0.5, 0.08, 0.03);
    }

    // 4. Warm sub-bass progression
    if (barStep === 0 || barStep === 8) {
      const rootFreq = SWAGNESS_BASS_ROOTS[bar];
      this.triggerSubBass(ctx, bus.dryInput, time, rootFreq, SWAGNESS_STEP_SEC * 7.2, 0.32);
    }

    // 5. Syncopated dark phonk cowbell / FM lead melody
    const leadFreq = SWAGNESS_LEAD_STEPS[step];
    if (leadFreq !== undefined) {
      this.triggerPhonkCowbell(ctx, bus.dryInput, time, leadFreq, 0.21);
    }
  }

  private trigger808Kick(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const clickOsc = ctx.createOscillator();
    const env = ctx.createGain();
    const clickEnv = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.065);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.28);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.3);

    // Subtle punch transient
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(220, time);
    clickOsc.frequency.exponentialRampToValueAtTime(75, time + 0.025);

    clickEnv.gain.setValueAtTime(peakGain * 0.32, time);
    clickEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.028);

    osc.connect(env);
    env.connect(dest);
    clickOsc.connect(clickEnv);
    clickEnv.connect(dest);

    this.registerSource(osc, [env]);
    this.registerSource(clickOsc, [clickEnv]);

    osc.start(time);
    osc.stop(time + 0.32);
    clickOsc.start(time);
    clickOsc.stop(time + 0.04);
  }

  private triggerTrapSnare(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    peakGain: number
  ): void {
    // Filtered noise snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, time);
    filter.Q.setValueAtTime(0.85, time);

    const noiseEnv = ctx.createGain();
    noiseEnv.gain.setValueAtTime(peakGain, time);
    noiseEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    noise.connect(filter);
    filter.connect(noiseEnv);
    noiseEnv.connect(dest);
    this.registerSource(noise, [filter, noiseEnv]);
    noise.start(time);
    noise.stop(time + 0.18);

    // Snare body thump
    const body = ctx.createOscillator();
    const bodyEnv = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(115, time + 0.07);

    bodyEnv.gain.setValueAtTime(peakGain * 0.65, time);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);

    body.connect(bodyEnv);
    bodyEnv.connect(dest);
    this.registerSource(body, [bodyEnv]);
    body.start(time);
    body.stop(time + 0.1);
  }

  private triggerHiHat(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    peakGain: number,
    durationSec: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7600, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(peakGain, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    noise.connect(hp);
    hp.connect(env);
    env.connect(dest);

    this.registerSource(noise, [hp, env]);
    noise.start(time);
    noise.stop(time + durationSec + 0.01);
  }

  private triggerPhonkCowbell(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    peakGain: number
  ): void {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    // Classic 808-style metallic cowbell ratio (~1 : 1.48)
    oscA.type = 'square';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 1.485, time);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.1, time);
    filter.Q.setValueAtTime(1.4, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.21);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env);
    env.connect(dest);

    this.registerSource(oscA, [filter, env]);
    this.registerSource(oscB, []);

    oscA.start(time);
    oscA.stop(time + 0.23);
    oscB.start(time);
    oscB.stop(time + 0.23);
  }

  private triggerSubBass(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    durationSec: number,
    peakGain: number
  ): void {
    const subOsc = ctx.createOscillator();
    const harmOsc = ctx.createOscillator();
    const harmGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq, time);

    harmOsc.type = 'triangle';
    harmOsc.frequency.setValueAtTime(freq * 2, time);
    harmGain.gain.value = 0.22;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.025);
    env.gain.setValueAtTime(peakGain * 0.85, time + durationSec * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    subOsc.connect(lp);
    harmOsc.connect(harmGain);
    harmGain.connect(lp);
    lp.connect(env);
    env.connect(dest);

    this.registerSource(subOsc, [harmGain, lp, env]);
    this.registerSource(harmOsc, []);

    subOsc.start(time);
    subOsc.stop(time + durationSec + 0.02);
    harmOsc.start(time);
    harmOsc.stop(time + durationSec + 0.02);
  }

  // ============================================================================
  // Track 2: Heartburn Slowed (92 BPM Slowed + Reverb Synthwave, C# maj / A# min)
  // ============================================================================

  private scheduleHeartburnStep(
    ctx: AudioContext,
    bus: TrackOutputBus,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 16);
    const barStep = step % 16;

    // 1. Lush detuned synthwave pad on bar downbeat
    if (barStep === 0) {
      const chord = HEARTBURN_CHORDS[bar];
      const padDuration = HEARTBURN_STEP_SEC * 15.5;
      for (const noteFreq of chord) {
        this.triggerSlowedPadVoice(ctx, bus, time, noteFreq, padDuration, 0.082);
      }
    }

    // 2. Deep slowed sub-bass on beats 1 & 3
    if (barStep === 0 || barStep === 8) {
      const bassFreq = HEARTBURN_BASS_ROOTS[bar];
      this.triggerSubBass(
        ctx,
        bus.dryInput,
        time,
        bassFreq,
        HEARTBURN_STEP_SEC * 7.6,
        0.3
      );
    }

    // 3. Soft lo-fi slowed pulse drums
    if (barStep === 0 || barStep === 6 || barStep === 10) {
      this.triggerSlowedKick(ctx, bus.dryInput, time, barStep === 0 ? 0.34 : 0.24);
    }
    if (barStep === 8) {
      this.triggerWashedSnare(ctx, bus, time, 0.16);
    } else if (bar === 3 && barStep === 14) {
      this.triggerWashedSnare(ctx, bus, time, 0.09);
    }

    // 4. Slow emotional bell arpeggio sent through delay/reverb bus
    const bellFreq = HEARTBURN_BELL_STEPS[step];
    if (bellFreq !== undefined) {
      this.triggerSlowedBell(ctx, bus, time, bellFreq, 0.16);
    }
  }

  private triggerSlowedPadVoice(
    ctx: AudioContext,
    bus: TrackOutputBus,
    time: number,
    freq: number,
    durationSec: number,
    peakGain: number
  ): void {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const wetSend = ctx.createGain();

    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);
    oscA.detune.setValueAtTime(-9, time);

    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq, time);
    oscB.detune.setValueAtTime(9, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, time);
    filter.frequency.linearRampToValueAtTime(1020, time + durationSec * 0.45);
    filter.frequency.linearRampToValueAtTime(580, time + durationSec);
    filter.Q.setValueAtTime(1.1, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.34);
    env.gain.setValueAtTime(peakGain * 0.85, time + durationSec * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec + 0.25);

    wetSend.gain.value = 0.55;

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env);
    env.connect(bus.dryInput);
    env.connect(wetSend);
    wetSend.connect(bus.wetInput);

    this.registerSource(oscA, [filter, env, wetSend]);
    this.registerSource(oscB, []);

    const stopAt = time + durationSec + 0.28;
    oscA.start(time);
    oscA.stop(stopAt);
    oscB.start(time);
    oscB.stop(stopAt);
  }

  private triggerSlowedBell(
    ctx: AudioContext,
    bus: TrackOutputBus,
    time: number,
    freq: number,
    peakGain: number
  ): void {
    const fundamental = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    const env = ctx.createGain();
    const wetSend = ctx.createGain();

    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, time);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtoneGain.gain.value = 0.16;

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.92);

    wetSend.gain.value = 0.85;

    fundamental.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(bus.dryInput);
    env.connect(wetSend);
    wetSend.connect(bus.wetInput);

    this.registerSource(fundamental, [overtoneGain, env, wetSend]);
    this.registerSource(overtone, []);

    fundamental.start(time);
    fundamental.stop(time + 0.95);
    overtone.start(time);
    overtone.stop(time + 0.95);
  }

  private triggerSlowedKick(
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

  private triggerWashedSnare(
    ctx: AudioContext,
    bus: TrackOutputBus,
    time: number,
    peakGain: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

    const wetSend = ctx.createGain();
    wetSend.gain.value = 0.95;

    noise.connect(lp);
    lp.connect(env);
    env.connect(bus.dryInput);
    env.connect(wetSend);
    wetSend.connect(bus.wetInput);

    this.registerSource(noise, [lp, env, wetSend]);
    noise.start(time);
    noise.stop(time + 0.24);
  }
}

export const emoteMusicService: EmoteMusicServiceApi = new EmoteMusicService();
export default emoteMusicService;
