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
  setDucked(ducked: boolean): void;
  dispose(): void;
}

export type EmoteMusicSnapshotListener = (snapshot: EmoteMusicSnapshot) => void;

const MUSIC_BASE_GAIN = 0.42;
const DUCK_MULTIPLIER = 0.35;
const SCHEDULER_INTERVAL_MS = 50;
const LOOKAHEAD_SEC = 0.15;
const TOTAL_LOOP_STEPS = 64; // 4 bars * 16th notes

export const ORIGINAL_AUDIO_URLS: Partial<Record<EmoteMusicTrackId, string>> = {
  swagness: '/audio/swagness.m4a',
  heartburn_slowed: '/audio/heartburn_slowed.m4a',
  tsundere_beat: '/audio/tsundere_beat.m4a',
};

const SWAGNESS_BPM = 128;
const SWAGNESS_STEP_SEC = 60 / SWAGNESS_BPM / 4;

const HEARTBURN_BPM = 92;
const HEARTBURN_STEP_SEC = 60 / HEARTBURN_BPM / 4;

const TSUNDERE_BPM = 155;
const TSUNDERE_STEP_SEC = 60 / TSUNDERE_BPM / 4;

type PresetDrumPattern = 'trap' | 'four_floor' | 'taiko' | 'tango' | 'waltz' | 'minimal';
type PresetTimbre =
  | 'clock'
  | 'slime_bubble'
  | 'shamisen'
  | 'celesta'
  | 'electro'
  | 'chiptune'
  | 'brass'
  | 'sub_pulse'
  | 'koto'
  | 'flute'
  | 'marimba';

interface LoopSynthPreset {
  mode: 'loop';
  bpm: number;
  drumPattern: PresetDrumPattern;
  timbre: PresetTimbre;
  bassRoots: readonly [number, number, number, number];
  chords: ReadonlyArray<readonly number[]>;
  leadSteps: Record<number, number>;
  wetMix: number;
  delaySec: number;
}

interface OneshotSynthPreset {
  mode: 'oneshot';
  bpm: number;
  timbre: PresetTimbre;
  durationMs: number;
  stingerNotes: ReadonlyArray<{ offsetSec: number; freq: number; durationSec: number; gain: number }>;
  sweepStartHz: number;
  sweepEndHz: number;
  wetMix: number;
  delaySec: number;
}

export type SynthPreset = LoopSynthPreset | OneshotSynthPreset;

type PresetTrackId = Exclude<
  EmoteMusicTrackId,
  'swagness' | 'heartburn_slowed' | 'tsundere_beat'
>;

export const SYNTH_PRESETS: Record<PresetTrackId, SynthPreset> = {
  // 3 One-shot Form-Shift SFX
  kurumi_shift_sfx: {
    mode: 'oneshot',
    bpm: 120,
    timbre: 'clock',
    durationMs: 1350,
    stingerNotes: [
      { offsetSec: 0.0, freq: 880.0, durationSec: 0.22, gain: 0.24 },   // A5 clock tick
      { offsetSec: 0.14, freq: 659.25, durationSec: 0.22, gain: 0.22 }, // E5
      { offsetSec: 0.28, freq: 523.25, durationSec: 0.26, gain: 0.24 }, // C5
      { offsetSec: 0.44, freq: 1046.5, durationSec: 0.55, gain: 0.26 }, // C6 chime
      { offsetSec: 0.62, freq: 1318.5, durationSec: 0.65, gain: 0.22 }, // E6 resonance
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
      { offsetSec: 0.0, freq: 392.0, durationSec: 0.16, gain: 0.22 },   // G4 bubble
      { offsetSec: 0.11, freq: 523.25, durationSec: 0.16, gain: 0.24 }, // C5
      { offsetSec: 0.22, freq: 659.25, durationSec: 0.18, gain: 0.25 }, // E5
      { offsetSec: 0.34, freq: 783.99, durationSec: 0.24, gain: 0.26 }, // G5
      { offsetSec: 0.48, freq: 1046.5, durationSec: 0.58, gain: 0.24 }, // C6 shimmer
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
      { offsetSec: 0.0, freq: 293.66, durationSec: 0.25, gain: 0.26 },  // D4 snap
      { offsetSec: 0.14, freq: 440.0, durationSec: 0.22, gain: 0.25 },  // A4
      { offsetSec: 0.28, freq: 587.33, durationSec: 0.25, gain: 0.26 }, // D5
      { offsetSec: 0.45, freq: 698.46, durationSec: 0.42, gain: 0.24 }, // F5 flame bloom
      { offsetSec: 0.62, freq: 880.0, durationSec: 0.62, gain: 0.24 },  // A5
    ],
    sweepStartHz: 140,
    sweepEndHz: 760,
    wetMix: 0.38,
    delaySec: 0.15,
  },

  // 14 Character-Exclusive Music Loops (64 16th-note steps = 4 bars)
  kurumi_clockwork_waltz: {
    mode: 'loop',
    bpm: 132,
    drumPattern: 'waltz',
    timbre: 'clock',
    bassRoots: [55.0, 43.65, 49.0, 41.2], // A1, F1, G1, E1
    chords: [
      [220.0, 261.63, 329.63],   // Am
      [174.61, 220.0, 261.63],   // F
      [196.0, 246.94, 293.66],   // G
      [164.81, 207.65, 246.94],  // E
    ],
    leadSteps: {
      0: 440.0, 4: 523.25, 8: 659.25, 12: 523.25,
      16: 698.46, 20: 659.25, 24: 587.33, 28: 523.25,
      32: 587.33, 36: 659.25, 40: 783.99, 44: 659.25,
      48: 659.25, 52: 587.33, 56: 523.25, 60: 415.3,
    },
    wetMix: 0.36,
    delaySec: 0.227,
  },
  rimuru_slime_groove: {
    mode: 'loop',
    bpm: 124,
    drumPattern: 'four_floor',
    timbre: 'slime_bubble',
    bassRoots: [65.41, 49.0, 55.0, 43.65], // C2, G1, A1, F1
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
    ],
    leadSteps: {
      0: 523.25, 3: 659.25, 6: 783.99, 10: 659.25, 14: 587.33,
      16: 587.33, 19: 783.99, 22: 987.77, 26: 783.99, 30: 659.25,
      32: 659.25, 35: 783.99, 38: 880.0, 42: 783.99, 46: 659.25,
      48: 698.46, 51: 880.0, 54: 1046.5, 58: 880.0, 62: 783.99,
    },
    wetMix: 0.3,
    delaySec: 0.181,
  },
  nezuko_bamboo_shamisen: {
    mode: 'loop',
    bpm: 136,
    drumPattern: 'taiko',
    timbre: 'shamisen',
    bassRoots: [73.42, 58.27, 65.41, 55.0], // D2, Bb1, C2, A1
    chords: [
      [293.66, 349.23, 440.0],  // Dm
      [233.08, 293.66, 349.23], // Bb
      [261.63, 329.63, 392.0],  // C
      [220.0, 277.18, 329.63],  // A
    ],
    leadSteps: {
      0: 587.33, 2: 659.25, 4: 698.46, 6: 880.0, 8: 698.46, 12: 587.33,
      16: 587.33, 18: 698.46, 20: 932.33, 24: 880.0, 28: 698.46,
      32: 523.25, 34: 659.25, 36: 783.99, 40: 698.46, 44: 659.25,
      48: 554.37, 50: 659.25, 52: 880.0, 56: 783.99, 60: 659.25, 62: 587.33,
    },
    wetMix: 0.26,
    delaySec: 0.165,
  },
  rem_maid_ice_chime: {
    mode: 'loop',
    bpm: 118,
    drumPattern: 'waltz',
    timbre: 'celesta',
    bassRoots: [61.74, 49.0, 55.0, 46.25], // B1, G1, A1, F#1
    chords: [
      [246.94, 293.66, 369.99], // Bm
      [196.0, 246.94, 293.66],  // G
      [220.0, 277.18, 329.63],  // A
      [185.0, 220.0, 277.18],   // F#m
    ],
    leadSteps: {
      0: 987.77, 4: 739.99, 8: 587.33, 12: 739.99,
      16: 783.99, 20: 987.77, 24: 1174.66, 28: 987.77,
      32: 880.0, 36: 1108.73, 40: 987.77, 44: 880.0,
      48: 739.99, 52: 880.0, 56: 987.77, 60: 1108.73,
    },
    wetMix: 0.44,
    delaySec: 0.254,
  },
  zero_two_darling_synth: {
    mode: 'loop',
    bpm: 128,
    drumPattern: 'four_floor',
    timbre: 'electro',
    bassRoots: [51.91, 41.2, 46.25, 38.89], // Ab1, E1, Gb1, Eb1
    chords: [
      [207.65, 261.63, 311.13], // Ab
      [164.81, 207.65, 246.94], // E
      [185.0, 233.08, 277.18],  // Gb
      [155.56, 196.0, 233.08],  // Eb
    ],
    leadSteps: {
      0: 622.25, 2: 622.25, 4: 783.99, 7: 622.25, 10: 523.25, 14: 466.16,
      16: 659.25, 18: 783.99, 20: 830.61, 24: 783.99, 28: 659.25,
      32: 554.37, 34: 622.25, 36: 739.99, 40: 622.25, 44: 554.37,
      48: 466.16, 50: 554.37, 52: 622.25, 56: 783.99, 60: 830.61,
    },
    wetMix: 0.28,
    delaySec: 0.175,
  },
  miku_vocaloid_160: {
    mode: 'loop',
    bpm: 160,
    drumPattern: 'four_floor',
    timbre: 'chiptune',
    bassRoots: [65.41, 73.42, 82.41, 55.0], // C2, D2, E2, A1
    chords: [
      [261.63, 329.63, 392.0], // C
      [293.66, 349.23, 440.0], // Dm
      [329.63, 392.0, 493.88], // Em
      [220.0, 261.63, 329.63], // Am
    ],
    leadSteps: {
      0: 1046.5, 2: 987.77, 4: 880.0, 6: 783.99, 8: 659.25, 10: 783.99, 12: 880.0, 14: 1046.5,
      16: 1174.66, 18: 1046.5, 20: 880.0, 22: 698.46, 24: 880.0, 28: 1046.5,
      32: 987.77, 34: 1174.66, 36: 1318.51, 40: 1174.66, 44: 987.77,
      48: 880.0, 50: 1046.5, 52: 1318.51, 56: 1174.66, 60: 1046.5, 62: 987.77,
    },
    wetMix: 0.22,
    delaySec: 0.14,
  },
  megumin_explosion_chant: {
    mode: 'loop',
    bpm: 142,
    drumPattern: 'taiko',
    timbre: 'brass',
    bassRoots: [49.0, 38.89, 43.65, 36.71], // G1, Eb1, F1, D1
    chords: [
      [196.0, 233.08, 293.66], // Gm
      [155.56, 196.0, 233.08], // Eb
      [174.61, 220.0, 261.63], // F
      [146.83, 185.0, 220.0],  // D
    ],
    leadSteps: {
      0: 392.0, 4: 466.16, 8: 587.33, 12: 783.99,
      16: 622.25, 20: 587.33, 24: 466.16, 28: 622.25,
      32: 523.25, 36: 587.33, 40: 698.46, 44: 587.33,
      48: 587.33, 52: 698.46, 56: 739.99, 60: 880.0,
    },
    wetMix: 0.38,
    delaySec: 0.211,
  },
  saber_avalon_anthem: {
    mode: 'loop',
    bpm: 126,
    drumPattern: 'taiko',
    timbre: 'brass',
    bassRoots: [73.42, 55.0, 61.74, 49.0], // D2, A1, B1, G1
    chords: [
      [293.66, 369.99, 440.0], // D
      [220.0, 277.18, 329.63], // A
      [246.94, 293.66, 369.99], // Bm
      [196.0, 246.94, 293.66], // G
    ],
    leadSteps: {
      0: 587.33, 4: 739.99, 6: 880.0, 10: 739.99, 14: 659.25,
      16: 554.37, 20: 659.25, 24: 880.0, 28: 739.99,
      32: 587.33, 36: 739.99, 40: 987.77, 44: 880.0,
      48: 783.99, 52: 880.0, 56: 1174.66, 60: 1108.73,
    },
    wetMix: 0.42,
    delaySec: 0.238,
  },
  makima_control_pulse: {
    mode: 'loop',
    bpm: 108,
    drumPattern: 'minimal',
    timbre: 'sub_pulse',
    bassRoots: [41.2, 43.65, 38.89, 36.71], // E1, F1, Eb1, D1
    chords: [
      [164.81, 196.0, 246.94], // Em
      [174.61, 207.65, 261.63], // Fm
      [155.56, 196.0, 233.08], // Ebmaj
      [146.83, 185.0, 220.0],  // D
    ],
    leadSteps: {
      0: 329.63, 6: 392.0, 12: 493.88,
      16: 349.23, 22: 415.3, 28: 523.25,
      32: 311.13, 38: 392.0, 44: 466.16,
      48: 293.66, 54: 369.99, 60: 440.0,
    },
    wetMix: 0.46,
    delaySec: 0.277,
  },
  raiden_electro_koto: {
    mode: 'loop',
    bpm: 140,
    drumPattern: 'trap',
    timbre: 'koto',
    bassRoots: [46.25, 36.71, 41.2, 34.65], // F#1, D1, E1, C#1
    chords: [
      [185.0, 220.0, 277.18],  // F#m
      [146.83, 185.0, 220.0],  // D
      [164.81, 207.65, 246.94], // E
      [138.59, 174.61, 207.65], // C#
    ],
    leadSteps: {
      0: 739.99, 2: 880.0, 4: 1108.73, 6: 880.0, 8: 739.99, 12: 659.25,
      16: 587.33, 18: 739.99, 20: 880.0, 24: 1174.66, 28: 880.0,
      32: 659.25, 34: 830.61, 36: 987.77, 40: 1108.73, 44: 987.77,
      48: 830.61, 50: 739.99, 52: 659.25, 56: 554.37, 60: 739.99,
    },
    wetMix: 0.34,
    delaySec: 0.214,
  },
  yor_assassin_tango: {
    mode: 'loop',
    bpm: 122,
    drumPattern: 'tango',
    timbre: 'shamisen',
    bassRoots: [55.0, 43.65, 49.0, 41.2], // A1, F1, G1, E1
    chords: [
      [220.0, 261.63, 329.63],  // Am
      [174.61, 220.0, 261.63],  // F
      [196.0, 246.94, 293.66],  // G
      [164.81, 207.65, 246.94], // E7
    ],
    leadSteps: {
      0: 440.0, 3: 523.25, 6: 659.25, 8: 622.25, 10: 659.25, 14: 523.25,
      16: 698.46, 19: 659.25, 22: 587.33, 24: 523.25, 28: 440.0,
      32: 493.88, 35: 587.33, 38: 698.46, 40: 659.25, 44: 587.33,
      48: 659.25, 51: 587.33, 54: 523.25, 56: 493.88, 60: 415.3,
    },
    wetMix: 0.25,
    delaySec: 0.184,
  },
  frieren_mana_lullaby: {
    mode: 'loop',
    bpm: 96,
    drumPattern: 'minimal',
    timbre: 'flute',
    bassRoots: [65.41, 49.0, 55.0, 43.65], // C2, G1, A1, F1
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [196.0, 246.94, 293.66, 392.0],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
    ],
    leadSteps: {
      0: 523.25, 4: 659.25, 8: 783.99, 12: 987.77,
      16: 783.99, 20: 659.25, 24: 587.33, 28: 783.99,
      32: 659.25, 36: 523.25, 40: 587.33, 44: 659.25,
      48: 523.25, 52: 587.33, 56: 659.25, 60: 783.99,
    },
    wetMix: 0.48,
    delaySec: 0.312,
  },
  asuna_sword_step: {
    mode: 'loop',
    bpm: 148,
    drumPattern: 'four_floor',
    timbre: 'electro',
    bassRoots: [82.41, 61.74, 69.3, 55.0], // E2, B1, C#2, A1
    chords: [
      [329.63, 415.3, 493.88],  // E
      [246.94, 311.13, 369.99], // B
      [277.18, 329.63, 415.3],  // C#m
      [220.0, 277.18, 329.63],  // A
    ],
    leadSteps: {
      0: 659.25, 2: 830.61, 4: 987.77, 6: 1318.51, 8: 1108.73, 12: 987.77,
      16: 987.77, 18: 830.61, 20: 739.99, 24: 830.61, 28: 987.77,
      32: 830.61, 34: 987.77, 36: 1108.73, 40: 1318.51, 44: 1108.73,
      48: 880.0, 50: 987.77, 52: 1108.73, 56: 1318.51, 60: 1244.51,
    },
    wetMix: 0.32,
    delaySec: 0.152,
  },
  hu_tao_ghost_jig: {
    mode: 'loop',
    bpm: 134,
    drumPattern: 'trap',
    timbre: 'marimba',
    bassRoots: [55.0, 49.0, 43.65, 41.2], // A1, G1, F1, E1
    chords: [
      [220.0, 261.63, 329.63],  // Am
      [196.0, 246.94, 293.66],  // G
      [174.61, 220.0, 261.63],  // F
      [164.81, 207.65, 246.94], // E
    ],
    leadSteps: {
      0: 880.0, 2: 1046.5, 4: 880.0, 6: 783.99, 8: 659.25, 10: 783.99, 12: 880.0,
      16: 783.99, 18: 987.77, 20: 783.99, 22: 659.25, 24: 587.33, 28: 659.25,
      32: 698.46, 34: 880.0, 36: 698.46, 38: 659.25, 40: 523.25, 44: 659.25,
      48: 659.25, 50: 830.61, 52: 987.77, 56: 830.61, 60: 659.25, 62: 880.0,
    },
    wetMix: 0.3,
    delaySec: 0.168,
  },
  astolfo_bunny_beat: {
    mode: 'loop',
    bpm: 150,
    drumPattern: 'trap',
    timbre: 'electro',
    bassRoots: [87.31, 98.0, 82.41, 110.0], // F2, G2, E2, A2
    chords: [
      [349.23, 440.0, 523.25],  // F
      [392.0, 493.88, 587.33],  // G
      [329.63, 392.0, 493.88],  // Em
      [220.0, 261.63, 329.63],  // Am
    ],
    leadSteps: {
      0: 698.46, 2: 880.0, 4: 1046.5, 6: 880.0, 8: 783.99, 10: 880.0, 12: 1046.5, 14: 1174.66,
      16: 783.99, 18: 987.77, 20: 1174.66, 22: 987.77, 24: 880.0, 28: 987.77, 30: 1174.66,
      32: 659.25, 34: 783.99, 36: 987.77, 38: 1174.66, 40: 1046.5, 44: 987.77, 46: 783.99,
      48: 880.0, 50: 1046.5, 52: 1318.51, 56: 1174.66, 58: 1046.5, 60: 880.0, 62: 1046.5,
    },
    wetMix: 0.28,
    delaySec: 0.15,
  },

  // 8 Male Aura-Farming Character-Exclusive Music Loops
  jotaro_stardust_theme: {
    mode: 'loop',
    bpm: 126,
    drumPattern: 'four_floor',
    timbre: 'brass',
    bassRoots: [41.2, 49.0, 55.0, 61.74], // E1, G1, A1, B1
    chords: [
      [164.81, 196.0, 246.94],  // Em
      [196.0, 246.94, 293.66],  // G
      [220.0, 261.63, 329.63],  // Am
      [246.94, 311.13, 369.99], // B
    ],
    leadSteps: {
      0: 329.63, 3: 392.0, 6: 493.88, 10: 440.0, 14: 392.0,
      16: 392.0, 19: 493.88, 22: 587.33, 26: 523.25, 30: 493.88,
      32: 440.0, 35: 523.25, 38: 659.25, 42: 587.33, 46: 523.25,
      48: 493.88, 51: 622.25, 54: 739.99, 58: 659.25, 62: 587.33,
    },
    wetMix: 0.3,
    delaySec: 0.238,
  },
  gojo_hollow_void: {
    mode: 'loop',
    bpm: 134,
    drumPattern: 'trap',
    timbre: 'sub_pulse',
    bassRoots: [69.3, 55.0, 61.74, 51.91], // C#2, A1, B1, G#1
    chords: [
      [277.18, 329.63, 415.3],  // C#m
      [220.0, 277.18, 329.63],  // A
      [246.94, 311.13, 369.99], // B
      [207.65, 246.94, 311.13], // G#m
    ],
    leadSteps: {
      0: 554.37, 4: 830.61, 8: 659.25, 12: 987.77,
      16: 440.0, 20: 659.25, 24: 880.0, 28: 830.61,
      32: 493.88, 36: 739.99, 40: 987.77, 44: 830.61,
      48: 415.3, 52: 622.25, 56: 830.61, 60: 1108.73,
    },
    wetMix: 0.45,
    delaySec: 0.224,
  },
  sjw_shadow_arise: {
    mode: 'loop',
    bpm: 130,
    drumPattern: 'trap',
    timbre: 'brass',
    bassRoots: [43.65, 58.27, 51.91, 49.0], // F1, Bb1, Ab1, G1
    chords: [
      [174.61, 207.65, 261.63], // Fm
      [233.08, 277.18, 349.23], // Bbm
      [207.65, 261.63, 311.13], // Ab
      [196.0, 246.94, 293.66],  // G
    ],
    leadSteps: {
      0: 349.23, 6: 415.3, 12: 523.25,
      16: 466.16, 22: 554.37, 28: 698.46,
      32: 415.3, 38: 523.25, 44: 622.25,
      48: 392.0, 54: 493.88, 60: 587.33, 62: 523.25,
    },
    wetMix: 0.44,
    delaySec: 0.231,
  },
  piccolo_namek_theme: {
    mode: 'loop',
    bpm: 138,
    drumPattern: 'taiko',
    timbre: 'electro',
    bassRoots: [55.0, 65.41, 73.42, 49.0], // A1, C2, D2, G1
    chords: [
      [220.0, 261.63, 329.63], // Am
      [261.63, 329.63, 392.0], // C
      [293.66, 349.23, 440.0], // Dm
      [196.0, 246.94, 293.66], // G
    ],
    leadSteps: {
      0: 440.0, 2: 523.25, 4: 659.25, 8: 587.33, 12: 523.25,
      16: 523.25, 18: 659.25, 20: 783.99, 24: 659.25, 28: 587.33,
      32: 587.33, 34: 698.46, 36: 880.0, 40: 783.99, 44: 698.46,
      48: 392.0, 50: 493.88, 52: 587.33, 56: 783.99, 60: 659.25,
    },
    wetMix: 0.3,
    delaySec: 0.217,
  },
  uchiha_susanoo_theme: {
    mode: 'loop',
    bpm: 140,
    drumPattern: 'taiko',
    timbre: 'koto',
    bassRoots: [41.2, 65.41, 55.0, 61.74], // E1, C2, A1, B1
    chords: [
      [164.81, 196.0, 246.94],  // Em
      [261.63, 329.63, 392.0],  // C
      [220.0, 261.63, 329.63],  // Am
      [246.94, 311.13, 369.99], // B
    ],
    leadSteps: {
      0: 659.25, 2: 739.99, 4: 783.99, 6: 987.77, 10: 783.99, 14: 659.25,
      16: 523.25, 18: 659.25, 20: 783.99, 24: 1046.5, 28: 783.99,
      32: 440.0, 34: 523.25, 36: 659.25, 40: 880.0, 44: 783.99,
      48: 622.25, 50: 739.99, 52: 987.77, 56: 880.0, 60: 739.99, 62: 659.25,
    },
    wetMix: 0.34,
    delaySec: 0.214,
  },
  gohan_beast_surge: {
    mode: 'loop',
    bpm: 152,
    drumPattern: 'four_floor',
    timbre: 'electro',
    bassRoots: [49.0, 58.27, 65.41, 73.42], // G1, Bb1, C2, D2
    chords: [
      [196.0, 233.08, 293.66], // Gm
      [233.08, 293.66, 349.23], // Bb
      [261.63, 311.13, 392.0],  // Cm
      [293.66, 369.99, 440.0],  // D
    ],
    leadSteps: {
      0: 783.99, 2: 932.33, 4: 1174.66, 6: 932.33, 8: 783.99, 12: 698.46,
      16: 932.33, 18: 1174.66, 20: 1396.91, 24: 1174.66, 28: 932.33,
      32: 1046.5, 34: 1244.51, 36: 1567.98, 40: 1244.51, 44: 1046.5,
      48: 1174.66, 50: 1479.98, 52: 1760.0, 56: 1479.98, 60: 1174.66,
    },
    wetMix: 0.28,
    delaySec: 0.197,
  },
  batman_gotham_theme: {
    mode: 'loop',
    bpm: 104,
    drumPattern: 'minimal',
    timbre: 'brass',
    bassRoots: [65.41, 51.91, 49.0, 61.74], // C2, Ab1, G1, B1
    chords: [
      [130.81, 155.56, 196.0], // Cm
      [207.65, 261.63, 311.13], // Ab
      [196.0, 233.08, 293.66],  // Gm
      [196.0, 246.94, 293.66],  // G
    ],
    leadSteps: {
      0: 261.63, 4: 311.13, 8: 392.0, 12: 349.23,
      16: 207.65, 20: 261.63, 24: 311.13, 28: 293.66,
      32: 196.0, 36: 233.08, 40: 293.66, 44: 261.63,
      48: 246.94, 52: 293.66, 56: 392.0, 60: 311.13,
    },
    wetMix: 0.42,
    delaySec: 0.288,
  },
  aizen_treachery_theme: {
    mode: 'loop',
    bpm: 120,
    drumPattern: 'waltz',
    timbre: 'clock',
    bassRoots: [73.42, 58.27, 65.41, 55.0], // D2, Bb1, C2, A1
    chords: [
      [293.66, 349.23, 440.0],  // Dm
      [233.08, 293.66, 349.23], // Bb
      [261.63, 329.63, 392.0],  // C
      [220.0, 277.18, 329.63],  // A
    ],
    leadSteps: {
      0: 587.33, 4: 698.46, 8: 880.0, 12: 698.46,
      16: 466.16, 20: 587.33, 24: 698.46, 28: 587.33,
      32: 523.25, 36: 659.25, 40: 783.99, 44: 659.25,
      48: 440.0, 52: 554.37, 56: 659.25, 60: 880.0,
    },
    wetMix: 0.4,
    delaySec: 0.25,
  },
};

function isLegacyTrackId(
  trackId: EmoteMusicTrackId
): trackId is 'swagness' | 'heartburn_slowed' | 'tsundere_beat' {
  return (
    trackId === 'swagness' ||
    trackId === 'heartburn_slowed' ||
    trackId === 'tsundere_beat'
  );
}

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

// Tsundere Beat ("It's Not Like I Like You!!", 155 BPM, C Major / A minor jazz-pop swing: F - C - E7 - Am/G)
const TSUNDERE_CHORDS: Record<number, readonly number[]> = {
  // Bar 1: Fmaj7 bouncy offbeats
  2: [349.23, 440.0, 523.25],
  6: [349.23, 440.0, 523.25],
  10: [349.23, 440.0, 523.25],
  14: [349.23, 440.0, 523.25],
  // Bar 2: Cmaj
  18: [261.63, 329.63, 392.0],
  22: [261.63, 329.63, 392.0],
  26: [261.63, 329.63, 392.0],
  30: [261.63, 329.63, 392.0],
  // Bar 3: E7
  34: [329.63, 415.3, 493.88, 587.33],
  38: [329.63, 415.3, 493.88],
  42: [329.63, 415.3, 493.88, 587.33],
  46: [329.63, 415.3, 493.88],
  // Bar 4: Am -> G
  50: [220.0, 261.63, 329.63],
  54: [220.0, 261.63, 329.63],
  58: [196.0, 246.94, 293.66],
  62: [196.0, 246.94, 293.66],
};

const TSUNDERE_WALKING_BASS: Record<number, number> = {
  // Bar 1: F2 walk
  0: 87.31,
  4: 110.0,
  8: 130.81,
  12: 110.0,
  // Bar 2: C2 walk
  16: 65.41,
  20: 82.41,
  24: 98.0,
  28: 82.41,
  // Bar 3: E2 walk
  32: 82.41,
  36: 103.83,
  40: 123.47,
  44: 110.0,
  // Bar 4: Am -> G turnaround
  48: 55.0,
  52: 65.41,
  56: 49.0,
  60: 73.42,
};

const TSUNDERE_LEAD_STEPS: Record<number, number> = {
  // Bar 1 (F): playful cheeky bounce
  0: 523.25,  // C5
  2: 587.33,  // D5
  4: 659.25,  // E5
  6: 698.46,  // F5
  8: 880.0,   // A5
  10: 783.99, // G5
  12: 698.46, // F5
  14: 659.25, // E5
  // Bar 2 (C)
  16: 783.99, // G5
  18: 659.25, // E5
  20: 523.25, // C5
  22: 587.33, // D5
  24: 659.25, // E5
  28: 523.25, // C5
  30: 587.33, // D5
  // Bar 3 (E7): sassy climb
  32: 659.25, // E5
  34: 830.61, // G#5
  36: 987.77, // B5
  40: 880.0,  // A5
  42: 830.61, // G#5
  44: 659.25, // E5
  46: 587.33, // D5
  // Bar 4 (Am -> G): "Hmph!" turnaround
  48: 523.25, // C5
  50: 659.25, // E5
  52: 880.0,  // A5
  56: 783.99, // G5
  58: 659.25, // E5
  60: 587.33, // D5
  62: 523.25, // C5
};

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
    // 14 Character-Exclusive Loops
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
    case 'astolfo_bunny_hop':
      return 'astolfo_bunny_beat';
    // 8 Male Aura-Farming Loops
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

export class EmoteMusicService implements EmoteMusicServiceApi {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeEmoteId: AuraEmoteId = 'none';
  private activeTrackId: EmoteMusicTrackId | null = null;
  private isPlaying = false;
  private ducked = false;
  private volume: number = readStoredEmoteVolume();

  private sessionId = 0;
  private schedulerTimer: number | null = null;
  private oneshotTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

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

    if (!isLegacyTrackId(trackId)) {
      const preset = SYNTH_PRESETS[trackId];
      if (preset && preset.wetMix > 0) {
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
    }

    // Swagness & Tsundere Beat: crisp punchy direct bus
    const dryGain = ctx.createGain();
    dryGain.gain.value = 1;
    dryGain.connect(trackMaster);
    this.trackNodes.push(dryGain);

    return { dryInput: dryGain, wetInput: dryGain };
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
    if (this.schedulerTimer !== null) {
      if (typeof window !== 'undefined') {
        window.clearInterval(this.schedulerTimer);
      } else {
        clearInterval(this.schedulerTimer);
      }
      this.schedulerTimer = null;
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

    const preset = isLegacyTrackId(trackId) ? null : SYNTH_PRESETS[trackId];
    const activeSession = this.sessionId;

    const originalUrl = ORIGINAL_AUDIO_URLS[trackId];
    if (originalUrl && typeof Audio !== 'undefined') {
      try {
        let audio = this.audioCache.get(trackId);
        if (!audio) {
          audio = new Audio(originalUrl);
          audio.preload = 'auto';
          this.audioCache.set(trackId, audio);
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
          return;
        }
        return;
      } catch {
        // Gracefully fall back to Web Audio synth if HTMLAudio play() is blocked or fails
        if (this.activeHtmlAudio) {
          try {
            this.activeHtmlAudio.pause();
            this.activeHtmlAudio.currentTime = 0;
          } catch {
            // Ignore cleanup error
          }
          this.activeHtmlAudio = null;
        }
        if (activeSession !== this.sessionId) {
          return;
        }
      }
    }

    if (preset?.mode === 'oneshot') {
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
      this.trackBus = this.createTrackBus(ctx, trackId);
      this.playOneshotStinger(ctx, this.trackBus, preset, ctx.currentTime + 0.015);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) {
      // Graceful degradation when Web Audio API is unavailable
      return;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    this.applyGain(true);

    this.trackBus = this.createTrackBus(ctx, trackId);
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.03;

    const stepSec =
      trackId === 'swagness'
        ? SWAGNESS_STEP_SEC
        : trackId === 'tsundere_beat'
          ? TSUNDERE_STEP_SEC
          : trackId === 'heartburn_slowed'
            ? HEARTBURN_STEP_SEC
            : 60 / (preset?.bpm ?? 120) / 4;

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
        } else if (trackId === 'tsundere_beat') {
          this.scheduleTsundereStep(this.ctx, this.trackBus, this.currentStep, this.nextStepTime);
        } else if (trackId === 'heartburn_slowed') {
          this.scheduleHeartburnStep(this.ctx, this.trackBus, this.currentStep, this.nextStepTime);
        } else if (preset && preset.mode === 'loop') {
          this.schedulePresetStep(
            this.ctx,
            this.trackBus,
            preset,
            stepSec,
            this.currentStep,
            this.nextStepTime
          );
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

  setDucked(ducked: boolean): void {
    const next = Boolean(ducked);
    if (this.ducked === next) return;
    this.ducked = next;
    this.applyGain(false);
    this.emitSnapshot();
  }

  dispose(): void {
    this.clearActiveAudio();
    this.audioCache.clear();
    this.listeners.clear();
    this.volumeListeners.clear();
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

  // ============================================================================
  // Track 3: Tsundere Beat ("It's Not Like I Like You!!", 155 BPM C Maj Swing)
  // ============================================================================

  private scheduleTsundereStep(
    ctx: AudioContext,
    bus: TrackOutputBus,
    step: number,
    time: number
  ): void {
    const barStep = step % 16;

    // 1. Bouncy pop-swing kick (beats 1, 3 + playful stomp syncopation on 10)
    if (barStep === 0 || barStep === 8 || barStep === 10) {
      this.trigger808Kick(ctx, bus.dryInput, time, barStep === 0 ? 0.44 : 0.34);
    }

    // 2. Crisp upbeat clap/snare on beats 2 & 4
    if (barStep === 4 || barStep === 12) {
      this.triggerTrapSnare(ctx, bus.dryInput, time, 0.28);
    }

    // 3. Swinging hi-hat groove
    if (barStep % 2 === 0 || barStep === 7 || barStep === 15) {
      const open = barStep === 6 || barStep === 14;
      this.triggerHiHat(
        ctx,
        bus.dryInput,
        time,
        open ? 0.11 : 0.08,
        open ? 0.1 : 0.032
      );
    }

    // 4. Walking bassline (F - C - E7 - Am/G)
    const bassFreq = TSUNDERE_WALKING_BASS[step];
    if (bassFreq !== undefined) {
      this.triggerSubBass(ctx, bus.dryInput, time, bassFreq, TSUNDERE_STEP_SEC * 3.4, 0.28);
    }

    // 5. Bouncy staccato off-beat chords
    const chord = TSUNDERE_CHORDS[step];
    if (chord) {
      for (const noteFreq of chord) {
        this.triggerTsunderePluck(ctx, bus.dryInput, time, noteFreq, 0.068, 0.14);
      }
    }

    // 6. Cheeky staccato anime lead melody
    const leadFreq = TSUNDERE_LEAD_STEPS[step];
    if (leadFreq !== undefined) {
      this.triggerTsunderePluck(ctx, bus.dryInput, time, leadFreq, 0.16, 0.19, true);
    }
  }

  private triggerTsunderePluck(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    peakGain: number,
    durationSec: number,
    isLead = false
  ): void {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = isLead ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, time);

    overtone.type = isLead ? 'sine' : 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtoneGain.gain.value = isLead ? 0.24 : 0.14;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isLead ? 3600 : 2200, time);
    filter.Q.setValueAtTime(0.8, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(dest);

    this.registerSource(osc, [overtoneGain, filter, env]);
    this.registerSource(overtone, []);

    osc.start(time);
    osc.stop(time + durationSec + 0.02);
    overtone.start(time);
    overtone.stop(time + durationSec + 0.02);
  }

  // ============================================================================
  // Preset-Driven Synthesizer (14 Character Loops + 3 Form-Shift SFX)
  // ============================================================================

  private schedulePresetStep(
    ctx: AudioContext,
    bus: TrackOutputBus,
    preset: LoopSynthPreset,
    stepSec: number,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 16);
    const barStep = step % 16;

    // 1. Drum Pattern
    this.schedulePresetDrums(ctx, bus, preset.drumPattern, bar, barStep, time);

    // 2. Bassline
    const bassFreq = preset.bassRoots[bar];
    if (preset.drumPattern === 'tango') {
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 12) {
        this.triggerSubBass(ctx, bus.dryInput, time, bassFreq, stepSec * 2.2, 0.28);
      }
    } else if (preset.drumPattern === 'waltz') {
      if (barStep === 0) {
        this.triggerSubBass(ctx, bus.dryInput, time, bassFreq, stepSec * 5.2, 0.26);
      } else if (barStep === 6 || barStep === 12) {
        this.triggerSubBass(ctx, bus.dryInput, time, bassFreq * 1.5, stepSec * 2.4, 0.16);
      }
    } else if (preset.drumPattern === 'four_floor') {
      if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 12) {
        const oct = barStep % 8 === 4 ? 2 : 1;
        this.triggerSubBass(ctx, bus.dryInput, time, bassFreq * oct, stepSec * 3.1, 0.27);
      }
    } else if (barStep === 0 || barStep === 8) {
      this.triggerSubBass(ctx, bus.dryInput, time, bassFreq, stepSec * 6.8, 0.29);
    }

    // 3. Chord Voicing
    const chord = preset.chords[bar];
    if (chord) {
      if (preset.drumPattern === 'waltz' && (barStep === 4 || barStep === 10)) {
        for (const freq of chord) {
          this.triggerTimbreVoice(ctx, bus, preset.timbre, time, freq, 0.055, stepSec * 3.2, false);
        }
      } else if (preset.drumPattern === 'tango' && (barStep === 0 || barStep === 6 || barStep === 12)) {
        for (const freq of chord) {
          this.triggerTimbreVoice(ctx, bus, preset.timbre, time, freq, 0.06, stepSec * 2.1, false);
        }
      } else if (barStep === 0 || (preset.drumPattern === 'four_floor' && barStep === 8)) {
        for (const freq of chord) {
          this.triggerTimbreVoice(
            ctx,
            bus,
            preset.timbre,
            time,
            freq,
            0.05,
            stepSec * (preset.drumPattern === 'minimal' ? 12 : 6.5),
            false
          );
        }
      }
    }

    // 4. Lead Melody
    const leadFreq = preset.leadSteps[step];
    if (leadFreq !== undefined) {
      this.triggerTimbreVoice(
        ctx,
        bus,
        preset.timbre,
        time,
        leadFreq,
        0.16,
        Math.max(0.14, stepSec * 2.4),
        true
      );
    }
  }

  private schedulePresetDrums(
    ctx: AudioContext,
    bus: TrackOutputBus,
    pattern: PresetDrumPattern,
    bar: number,
    barStep: number,
    time: number
  ): void {
    switch (pattern) {
      case 'four_floor': {
        if (barStep % 4 === 0) {
          this.trigger808Kick(ctx, bus.dryInput, time, 0.42);
        }
        if (barStep === 4 || barStep === 12) {
          this.triggerTrapSnare(ctx, bus.dryInput, time, 0.25);
        }
        if (barStep % 2 === 1) {
          this.triggerHiHat(ctx, bus.dryInput, time, 0.09, 0.048);
        }
        break;
      }
      case 'trap': {
        if (barStep === 0 || barStep === 6 || barStep === 10 || (bar === 3 && barStep === 14)) {
          this.trigger808Kick(ctx, bus.dryInput, time, barStep === 0 ? 0.46 : 0.36);
        }
        if (barStep === 4 || barStep === 12) {
          this.triggerTrapSnare(ctx, bus.dryInput, time, 0.28);
        }
        this.triggerHiHat(
          ctx,
          bus.dryInput,
          time,
          barStep % 2 === 0 ? 0.095 : 0.055,
          barStep === 14 ? 0.1 : 0.032
        );
        break;
      }
      case 'taiko': {
        if (barStep === 0 || barStep === 6 || barStep === 8) {
          this.triggerSlowedKick(ctx, bus.dryInput, time, barStep === 0 ? 0.48 : 0.34);
        }
        if (barStep === 4 || barStep === 12 || (bar === 3 && barStep === 14)) {
          this.triggerTrapSnare(ctx, bus.dryInput, time, 0.24);
        }
        if (barStep % 4 === 2) {
          this.triggerHiHat(ctx, bus.dryInput, time, 0.075, 0.04);
        }
        break;
      }
      case 'tango': {
        // Habanera-inspired tango pulse: 1 . . a 2 . 3 . 4 .
        if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 12) {
          this.triggerSlowedKick(ctx, bus.dryInput, time, barStep === 0 ? 0.42 : 0.3);
        }
        if (barStep === 6 || barStep === 14) {
          this.triggerTrapSnare(ctx, bus.dryInput, time, 0.2);
        }
        if (barStep % 2 === 0) {
          this.triggerHiHat(ctx, bus.dryInput, time, 0.07, 0.03);
        }
        break;
      }
      case 'waltz': {
        // 3/4-feel across 16 steps (downbeat + crisp light accents)
        if (barStep === 0) {
          this.triggerSlowedKick(ctx, bus.dryInput, time, 0.36);
        }
        if (barStep === 5 || barStep === 11) {
          this.triggerHiHat(ctx, bus.dryInput, time, 0.085, 0.045);
        }
        if (barStep === 12) {
          this.triggerWashedSnare(ctx, bus, time, 0.12);
        }
        break;
      }
      case 'minimal':
      default: {
        if (barStep === 0 || barStep === 10) {
          this.triggerSlowedKick(ctx, bus.dryInput, time, 0.3);
        }
        if (barStep === 8) {
          this.triggerWashedSnare(ctx, bus, time, 0.13);
        }
        if (barStep % 4 === 2) {
          this.triggerHiHat(ctx, bus.dryInput, time, 0.045, 0.03);
        }
        break;
      }
    }
  }

  private triggerTimbreVoice(
    ctx: AudioContext,
    bus: TrackOutputBus,
    timbre: PresetTimbre,
    time: number,
    freq: number,
    peakGain: number,
    durationSec: number,
    isLead: boolean
  ): void {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscBGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const wetSend = ctx.createGain();

    let attack = 0.008;
    let effectiveDuration = durationSec;

    switch (timbre) {
      case 'clock':
        oscA.type = isLead ? 'triangle' : 'square';
        oscB.type = 'sine';
        oscB.frequency.setValueAtTime(freq * 3, time);
        oscBGain.gain.value = isLead ? 0.2 : 0.08;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(Math.min(5000, freq * 2.5), time);
        filter.Q.setValueAtTime(1.2, time);
        attack = 0.004;
        break;
      case 'slime_bubble':
        oscA.type = 'sine';
        oscB.type = 'triangle';
        if (isLead) {
          oscA.frequency.setValueAtTime(freq * 0.88, time);
          oscA.frequency.exponentialRampToValueAtTime(freq, time + 0.045);
        } else {
          oscA.frequency.setValueAtTime(freq, time);
        }
        oscB.frequency.setValueAtTime(freq * 2, time);
        oscBGain.gain.value = 0.15;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isLead ? 3200 : 1800, time);
        filter.Q.setValueAtTime(2.6, time);
        attack = 0.012;
        break;
      case 'shamisen':
      case 'koto':
        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(freq * (timbre === 'koto' ? 2 : 1.5), time);
        oscBGain.gain.value = 0.25;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(timbre === 'koto' ? 4200 : 3400, time);
        filter.frequency.exponentialRampToValueAtTime(900, time + effectiveDuration);
        filter.Q.setValueAtTime(1.4, time);
        attack = 0.003;
        break;
      case 'celesta':
        oscA.type = 'sine';
        oscB.type = 'sine';
        oscB.frequency.setValueAtTime(freq * 4, time);
        oscBGain.gain.value = 0.14;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(5200, time);
        filter.Q.setValueAtTime(0.6, time);
        effectiveDuration = Math.max(durationSec, 0.42);
        attack = 0.005;
        break;
      case 'chiptune':
        oscA.type = isLead ? 'square' : 'triangle';
        oscB.type = 'square';
        oscB.frequency.setValueAtTime(freq * 0.5, time);
        oscBGain.gain.value = 0.18;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(4800, time);
        filter.Q.setValueAtTime(0.7, time);
        attack = 0.003;
        break;
      case 'brass':
        oscA.type = 'sawtooth';
        oscB.type = 'sawtooth';
        oscB.frequency.setValueAtTime(freq, time);
        oscB.detune.setValueAtTime(8, time);
        oscBGain.gain.value = 0.55;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, time);
        filter.frequency.linearRampToValueAtTime(isLead ? 2800 : 1700, time + 0.08);
        filter.Q.setValueAtTime(1.1, time);
        attack = 0.025;
        break;
      case 'sub_pulse':
        oscA.type = 'sine';
        oscB.type = 'sawtooth';
        oscB.frequency.setValueAtTime(freq, time);
        oscBGain.gain.value = 0.25;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isLead ? 1200 : 720, time);
        filter.Q.setValueAtTime(1.8, time);
        attack = 0.02;
        break;
      case 'flute':
        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(freq * 2, time);
        oscBGain.gain.value = 0.1;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2600, time);
        filter.Q.setValueAtTime(0.7, time);
        attack = 0.045;
        effectiveDuration = Math.max(durationSec, 0.45);
        break;
      case 'marimba':
        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(freq * 4, time);
        oscBGain.gain.value = 0.12;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, time);
        filter.Q.setValueAtTime(0.9, time);
        attack = 0.004;
        effectiveDuration = Math.min(durationSec, 0.22);
        break;
      case 'electro':
      default:
        oscA.type = 'sawtooth';
        oscB.type = 'square';
        oscB.frequency.setValueAtTime(freq * 2, time);
        oscBGain.gain.value = isLead ? 0.22 : 0.12;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isLead ? 3800 : 2100, time);
        filter.Q.setValueAtTime(1.2, time);
        attack = 0.006;
        break;
    }

    if (timbre !== 'slime_bubble' || !isLead) {
      oscA.frequency.setValueAtTime(freq, time);
    }

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, time + effectiveDuration);

    wetSend.gain.value = isLead ? 0.55 : 0.35;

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

    const stopAt = time + effectiveDuration + 0.03;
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
    // 1. Rising / morphing frequency sweep layer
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

    // 2. Impact sub pulse
    this.triggerSlowedKick(ctx, bus.dryInput, startTime, 0.38);
    this.triggerSlowedKick(ctx, bus.dryInput, startTime + 0.44, 0.34);

    // 3. Multi-note stinger chime / burst
    for (const note of preset.stingerNotes) {
      this.triggerTimbreVoice(
        ctx,
        bus,
        preset.timbre,
        startTime + note.offsetSec,
        note.freq,
        note.gain,
        note.durationSec,
        true
      );
    }
  }
}

export const emoteMusicService: EmoteMusicServiceApi = new EmoteMusicService();
export default emoteMusicService;
