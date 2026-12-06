import type { Socket } from 'socket.io-client';
import type {
  AudioInputDeviceInfo,
  MicPermissionStatus,
  PeerVoiceSnapshotState,
  RoomState,
  VoiceAudioSnapshot,
} from '../types/game';
import { getSocket } from './socket';

const STORAGE_KEY_MIC_GAIN = 'ms3d_mic_gain_v1';
const STORAGE_KEY_VOICE_VOLUME = 'ms3d_voice_volume_v1';
const STORAGE_KEY_MIC_DEVICE = 'ms3d_mic_device_v1';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

const METER_INTERVAL_MS = 85;
const SPEAKING_THRESHOLD = 7; // 0..100 scale
const MAX_PENDING_ICE_CANDIDATES = 64;

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function readStorageNumber(key: string, min: number, max: number, fallback: number): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return clampNumber(Number.parseFloat(raw), min, max, fallback);
  } catch {
    return fallback;
  }
}

function readStorageString(key: string, fallback = ''): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorageString(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors
  }
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function computeAnalyserLevel(
  analyser: AnalyserNode | null,
  buffer: Uint8Array<ArrayBuffer> | null
): number {
  if (!analyser || !buffer) return 0;
  analyser.getByteTimeDomainData(buffer);
  let sumSquares = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    const normalized = (buffer[i] - 128) / 128;
    sumSquares += normalized * normalized;
  }
  const rms = Math.sqrt(sumSquares / buffer.length);
  return Math.min(100, Math.round(rms * 280));
}

interface PeerConnectionEntry {
  peerId: string;
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  sender: RTCRtpSender | null;
  recvTransceiver: RTCRtpTransceiver | null;
  remoteStream: MediaStream | null;
  audioEl: HTMLAudioElement | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  analyserBuffer: Uint8Array<ArrayBuffer> | null;
  muted: boolean;
  connected: boolean;
  speaking: boolean;
  locallyMuted: boolean;
}

export type VoiceSnapshotListener = (snapshot: VoiceAudioSnapshot) => void;

export class WebRTCVoiceService {
  private socket: Socket;
  private myPlayerId: string = '';
  private room: RoomState | null = null;

  private audioCtx: AudioContext | null = null;
  private rawMicStream: MediaStream | null = null;
  private micSourceNode: MediaStreamAudioSourceNode | null = null;
  private micGainNode: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micAnalyserBuffer: Uint8Array<ArrayBuffer> | null = null;
  private micDestination: MediaStreamAudioDestinationNode | null = null;

  private peers: Map<string, PeerConnectionEntry> = new Map();
  private activeVoicePeerIds: Set<string> = new Set();
  private locallyMutedPeers: Set<string> = new Set();
  private cachedPeerMuted: Map<string, boolean> = new Map();
  private listeners: Set<VoiceSnapshotListener> = new Set();
  private meterTimerId: number | null = null;
  private deviceChangeBound = false;

  public enabled = false;
  public muted = true;
  public micStatus: MicPermissionStatus = 'idle';
  public micLevel = 0;
  public micGain = readStorageNumber(STORAGE_KEY_MIC_GAIN, 0, 2, 1.0);
  public voiceVolume = readStorageNumber(STORAGE_KEY_VOICE_VOLUME, 0, 1, 0.85);
  public selectedDeviceId = readStorageString(STORAGE_KEY_MIC_DEVICE, '');
  public devices: AudioInputDeviceInfo[] = [];
  public speakingPeers: Record<string, boolean> = {};
  public peerStates: Record<string, PeerVoiceSnapshotState> = {};

  constructor(socket?: Socket) {
    this.socket = socket ?? getSocket();
  }

  setSocket(socket: Socket): void {
    this.socket = socket;
  }

  subscribe(listener: VoiceSnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): VoiceAudioSnapshot {
    return {
      voiceActive: this.enabled,
      muted: this.muted,
      micStatus: this.micStatus,
      micLevel: this.micLevel,
      micGain: this.micGain,
      voiceVolume: this.voiceVolume,
      selectedDeviceId: this.selectedDeviceId,
      devices: [...this.devices],
      speakingPeers: { ...this.speakingPeers },
      peerStates: { ...this.peerStates },
    };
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

  private syncPeerStatesMap(): void {
    const nextPeerStates: Record<string, PeerVoiceSnapshotState> = {};
    const nextSpeaking: Record<string, boolean> = {};
    this.peers.forEach((entry, peerId) => {
      nextPeerStates[peerId] = {
        muted: entry.muted,
        connected: entry.connected,
        speaking: entry.speaking,
        locallyMuted: entry.locallyMuted,
      };
      if (entry.speaking) {
        nextSpeaking[peerId] = true;
      }
    });
    if (this.enabled && !this.muted && this.micLevel > SPEAKING_THRESHOLD && this.myPlayerId) {
      nextSpeaking[this.myPlayerId] = true;
    }
    this.peerStates = nextPeerStates;
    this.speakingPeers = nextSpeaking;
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioCtx && this.audioCtx.state === 'closed') {
      this.audioCtx = null;
      this.micSourceNode = null;
      this.micGainNode = null;
      this.micAnalyser = null;
      this.micAnalyserBuffer = null;
      this.micDestination = null;
    }
    if (!this.audioCtx) {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return null;
      try {
        this.audioCtx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  async unlockAudio(): Promise<void> {
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore until next user gesture
      }
    }
    this.peers.forEach((entry) => {
      if (entry.audioEl && entry.audioEl.paused && entry.remoteStream) {
        void entry.audioEl.play().catch(() => {});
      }
    });
  }

  private bindDeviceChange(): void {
    if (this.deviceChangeBound) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.addEventListener) {
      return;
    }
    navigator.mediaDevices.addEventListener('devicechange', this.handleDeviceChange);
    this.deviceChangeBound = true;
  }

  private unbindDeviceChange(): void {
    if (!this.deviceChangeBound) return;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.removeEventListener) {
      navigator.mediaDevices.removeEventListener('devicechange', this.handleDeviceChange);
    }
    this.deviceChangeBound = false;
  }

  private handleDeviceChange = (): void => {
    void this.refreshDevices().then(async () => {
      if (
        this.selectedDeviceId &&
        !this.devices.some((d) => d.deviceId === this.selectedDeviceId)
      ) {
        this.selectedDeviceId = '';
        writeStorageString(STORAGE_KEY_MIC_DEVICE, '');
        if (this.enabled && this.micStatus === 'granted') {
          await this.acquireMicStream('');
        }
      }
      this.emitSnapshot();
    });
  };

  async refreshDevices(): Promise<AudioInputDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      this.devices = [];
      return this.devices;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = list.filter((d) => d.kind === 'audioinput');
      this.devices = audioInputs.map((d, index) => ({
        deviceId: d.deviceId,
        label: d.label?.trim() || `Micro ${index + 1}`,
      }));
    } catch {
      this.devices = [];
    }
    return [...this.devices];
  }

  private getProcessedTrack(): MediaStreamTrack | null {
    if (this.micDestination) {
      const tracks = this.micDestination.stream.getAudioTracks();
      if (tracks.length > 0) return tracks[0];
    }
    if (this.rawMicStream) {
      const tracks = this.rawMicStream.getAudioTracks();
      if (tracks.length > 0) return tracks[0];
    }
    return null;
  }

  private teardownMicPipeline(): void {
    if (this.micSourceNode) {
      try {
        this.micSourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.micSourceNode = null;
    }
    if (this.micGainNode) {
      try {
        this.micGainNode.disconnect();
      } catch {
        // Ignore
      }
      this.micGainNode = null;
    }
    if (this.micAnalyser) {
      try {
        this.micAnalyser.disconnect();
      } catch {
        // Ignore
      }
      this.micAnalyser = null;
    }
    this.micAnalyserBuffer = null;
    if (this.micDestination) {
      try {
        this.micDestination.stream.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore
      }
      this.micDestination = null;
    }
    if (this.rawMicStream) {
      this.rawMicStream.getTracks().forEach((t) => t.stop());
      this.rawMicStream = null;
    }
    this.micLevel = 0;
  }

  private async attachLocalTrackToPeer(entry: PeerConnectionEntry): Promise<void> {
    const track = this.getProcessedTrack();
    if (!track) return;

    const stream = this.micDestination?.stream ?? this.rawMicStream;
    if (!stream) return;

    if (entry.sender) {
      try {
        await entry.sender.replaceTrack(track);
        return;
      } catch {
        // Fall through to addTrack if replaceTrack fails
      }
    }

    if (entry.recvTransceiver) {
      try {
        entry.recvTransceiver.direction = 'sendrecv';
        await entry.recvTransceiver.sender.replaceTrack(track);
        entry.sender = entry.recvTransceiver.sender;
        return;
      } catch {
        // Fall through
      }
    }

    try {
      entry.sender = entry.pc.addTrack(track, stream);
    } catch {
      // Ignore if PC is closed
    }
  }

  private async acquireMicStream(deviceId: string): Promise<{ ok: boolean; error?: string }> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.micStatus = 'unavailable';
      this.muted = true;
      this.emitSnapshot();
      return {
        ok: false,
        error: 'Trình duyệt không hỗ trợ micro — đang ở chế độ chỉ nghe.',
      };
    }

    this.micStatus = 'prompt';
    this.emitSnapshot();

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      this.teardownMicPipeline();
      this.rawMicStream = stream;
      this.micStatus = 'granted';

      const ctx = this.ensureAudioContext();
      if (ctx) {
        const source = ctx.createMediaStreamSource(stream);
        const gainNode = ctx.createGain();
        gainNode.gain.value = this.micGain;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.7;

        const destination = ctx.createMediaStreamDestination();

        source.connect(gainNode);
        gainNode.connect(analyser);
        analyser.connect(destination);

        this.micSourceNode = source;
        this.micGainNode = gainNode;
        this.micAnalyser = analyser;
        this.micAnalyserBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        this.micDestination = destination;
      }

      const processedTrack = this.getProcessedTrack();
      if (processedTrack) {
        processedTrack.enabled = !this.muted;
      }

      await this.refreshDevices();
      if (!deviceId && this.devices.length > 0) {
        const activeLabel = stream.getAudioTracks()[0]?.label;
        const matched = this.devices.find((d) => d.label === activeLabel);
        if (matched) {
          this.selectedDeviceId = matched.deviceId;
        }
      }

      await Promise.all(
        Array.from(this.peers.values()).map((entry) => this.attachLocalTrackToPeer(entry))
      );

      this.emitSnapshot();
      return { ok: true };
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        this.micStatus = 'denied';
        this.muted = true;
        this.emitSnapshot();
        return {
          ok: false,
          error: 'Bạn đã từ chối quyền micro — đang bật chế độ chỉ nghe bạn bè.',
        };
      }
      this.micStatus = 'unavailable';
      this.muted = true;
      this.emitSnapshot();
      return {
        ok: false,
        error: 'Không tìm thấy thiết bị micro — đang bật chế độ chỉ nghe.',
      };
    }
  }

  private startMeterLoop(): void {
    if (this.meterTimerId !== null || typeof window === 'undefined') return;
    this.meterTimerId = window.setInterval(() => {
      if (!this.enabled) return;
      if (typeof document !== 'undefined' && document.hidden) return;

      let changed = false;

      const nextMicLevel =
        !this.muted && this.micStatus === 'granted'
          ? computeAnalyserLevel(this.micAnalyser, this.micAnalyserBuffer)
          : 0;

      if (
        Math.abs(nextMicLevel - this.micLevel) >= 2 ||
        (nextMicLevel === 0 && this.micLevel !== 0) ||
        (nextMicLevel > SPEAKING_THRESHOLD) !== (this.micLevel > SPEAKING_THRESHOLD)
      ) {
        this.micLevel = nextMicLevel;
        changed = true;
      }

      this.peers.forEach((entry) => {
        const ghostMuted = this.isPeerGhostMuted(entry.peerId);
        const silencedMuted = this.isPeerSilencedMuted(entry.peerId);
        const level =
          !entry.muted && !ghostMuted && !silencedMuted && !entry.locallyMuted
            ? computeAnalyserLevel(entry.analyser, entry.analyserBuffer)
            : 0;
        const nextSpeaking = level > SPEAKING_THRESHOLD;
        if (nextSpeaking !== entry.speaking) {
          entry.speaking = nextSpeaking;
          changed = true;
        }
      });

      if (changed) {
        this.syncPeerStatesMap();
        this.emitSnapshot();
      }
    }, METER_INTERVAL_MS);
  }

  private stopMeterLoop(): void {
    if (this.meterTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.meterTimerId);
      this.meterTimerId = null;
    }
    this.micLevel = 0;
  }

  private emitSignal(
    toPlayerId: string,
    type: 'offer' | 'answer' | 'ice-candidate',
    payload: unknown
  ): void {
    if (!toPlayerId || !payload) return;
    this.socket.emit('webrtc:signal', {
      toPlayerId,
      type,
      payload,
    });
  }

  private emitMicState(): void {
    this.socket.emit('webrtc:mic_state', { muted: this.muted });
  }

  async joinVoice(myPlayerId?: string): Promise<{ enabled: boolean; muted: boolean; error?: string }> {
    if (myPlayerId) {
      this.myPlayerId = myPlayerId;
    }
    await this.unlockAudio();
    this.bindDeviceChange();
    this.startMeterLoop();

    if (!this.enabled) {
      this.enabled = true;
      this.socket.emit('webrtc:join_voice');
      for (const peerId of this.activeVoicePeerIds) {
        if (!this.isPeerGhostMuted(peerId)) {
          this.ensurePeer(peerId);
        }
      }
    }

    if (this.micStatus !== 'granted' && this.micStatus !== 'denied') {
      const micResult = await this.acquireMicStream(this.selectedDeviceId);
      if (!micResult.ok) {
        this.muted = true;
        this.emitMicState();
        this.syncPeerStatesMap();
        this.emitSnapshot();
        return { enabled: true, muted: true, error: micResult.error };
      }
    }

    this.emitMicState();
    this.syncPeerStatesMap();
    this.emitSnapshot();
    return { enabled: this.enabled, muted: this.muted };
  }

  leaveVoice(): void {
    if (this.enabled) {
      try {
        this.socket.emit('webrtc:leave_voice');
      } catch {
        // Ignore if socket disconnected
      }
    }
    this.disposePeers();
    this.teardownMicPipeline();
    this.stopMeterLoop();
    this.enabled = false;
    this.muted = true;
    if (this.micStatus === 'granted') {
      this.micStatus = 'idle';
    }
    this.syncPeerStatesMap();
    this.emitSnapshot();
  }

  async toggleMic(): Promise<{ enabled: boolean; muted: boolean; error?: string }> {
    await this.unlockAudio();
    this.bindDeviceChange();
    this.startMeterLoop();

    if (!this.enabled) {
      this.enabled = true;
      this.muted = false;
      this.socket.emit('webrtc:join_voice');
      for (const peerId of this.activeVoicePeerIds) {
        if (!this.isPeerGhostMuted(peerId)) {
          this.ensurePeer(peerId);
        }
      }

      const micResult = await this.acquireMicStream(this.selectedDeviceId);
      if (!micResult.ok) {
        this.muted = true;
        this.emitMicState();
        this.syncPeerStatesMap();
        this.emitSnapshot();
        return { enabled: true, muted: true, error: micResult.error };
      }

      this.emitMicState();
      this.syncPeerStatesMap();
      this.emitSnapshot();
      return { enabled: true, muted: false };
    }

    if (this.muted && this.micStatus !== 'granted') {
      this.muted = false;
      const micResult = await this.acquireMicStream(this.selectedDeviceId);
      if (!micResult.ok) {
        this.muted = true;
        this.emitMicState();
        this.syncPeerStatesMap();
        this.emitSnapshot();
        return { enabled: true, muted: true, error: micResult.error };
      }
      this.emitMicState();
      this.syncPeerStatesMap();
      this.emitSnapshot();
      return { enabled: true, muted: false };
    }

    this.muted = !this.muted;
    const track = this.getProcessedTrack();
    if (track) {
      track.enabled = !this.muted;
    }
    this.emitMicState();
    this.syncPeerStatesMap();
    this.emitSnapshot();
    return { enabled: this.enabled, muted: this.muted };
  }

  forceMute(): void {
    this.muted = true;
    const track = this.getProcessedTrack();
    if (track) {
      track.enabled = false;
    }
    this.micLevel = 0;
    this.emitMicState();
    this.syncPeerStatesMap();
    this.emitSnapshot();
  }

  async selectDevice(deviceId: string): Promise<{ ok: boolean; error?: string }> {
    this.selectedDeviceId = deviceId;
    writeStorageString(STORAGE_KEY_MIC_DEVICE, deviceId);
    if (!this.enabled && this.micStatus !== 'granted') {
      this.emitSnapshot();
      return { ok: true };
    }
    return this.acquireMicStream(deviceId);
  }

  setMicGain(gain: number): void {
    const next = clampNumber(gain, 0, 2, 1.0);
    this.micGain = next;
    writeStorageString(STORAGE_KEY_MIC_GAIN, next.toFixed(3));
    if (this.micGainNode && this.audioCtx) {
      try {
        this.micGainNode.gain.setTargetAtTime(next, this.audioCtx.currentTime, 0.015);
      } catch {
        this.micGainNode.gain.value = next;
      }
    }
    this.emitSnapshot();
  }

  setVoiceVolume(volume: number): void {
    const next = clampNumber(volume, 0, 1, 0.85);
    this.voiceVolume = next;
    writeStorageString(STORAGE_KEY_VOICE_VOLUME, next.toFixed(3));
    this.applyAudioPolicies();
    this.emitSnapshot();
  }

  togglePeerLocalMute(playerId: string): void {
    if (!playerId || playerId === this.myPlayerId) return;
    if (this.locallyMutedPeers.has(playerId)) {
      this.locallyMutedPeers.delete(playerId);
    } else {
      this.locallyMutedPeers.add(playerId);
    }
    const entry = this.peers.get(playerId);
    if (entry) {
      entry.locallyMuted = this.locallyMutedPeers.has(playerId);
      if (entry.locallyMuted) {
        entry.speaking = false;
      }
      this.applyPeerAudioPolicy(entry);
    }
    this.syncPeerStatesMap();
    this.emitSnapshot();
  }

  updateRoomContext(room: RoomState | null, myPlayerId: string | null): void {
    this.room = room;
    if (myPlayerId !== null) {
      this.myPlayerId = myPlayerId;
    }

    if (!room) {
      this.activeVoicePeerIds.clear();
    } else if (Array.isArray(room.voicePeerIds)) {
      this.activeVoicePeerIds = new Set(
        room.voicePeerIds.filter(
          (id) => typeof id === 'string' && id.trim().length > 0 && id !== this.myPlayerId
        )
      );
      for (const existingId of Array.from(this.peers.keys())) {
        if (!this.activeVoicePeerIds.has(existingId)) {
          this.disposePeer(existingId);
        }
      }
    }

    if (room && this.myPlayerId) {
      const me = room.players.find((p) => p.id === this.myPlayerId);
      if (me?.isSilenced && !this.muted) {
        this.forceMute();
      }
    }

    this.applyAudioPolicies();
    this.syncPeerStatesMap();
    this.emitSnapshot();
  }

  private isPeerGhostMuted(peerId: string): boolean {
    if (!this.room || !this.myPlayerId) return false;
    if (this.room.phase === 'LOBBY' || this.room.phase === 'GAME_OVER') {
      return false;
    }
    const me = this.room.players.find((p) => p.id === this.myPlayerId);
    const peer = this.room.players.find((p) => p.id === peerId);
    if (!me || !peer) return false;
    return me.isAlive && !peer.isAlive;
  }

  private isPeerSilencedMuted(peerId: string): boolean {
    if (!this.room) return false;
    if (this.room.phase === 'LOBBY' || this.room.phase === 'GAME_OVER') {
      return false;
    }
    if (this.room.silencedPlayerId === peerId) return true;
    const peer = this.room.players.find((p) => p.id === peerId);
    return Boolean(peer?.isSilenced);
  }

  private applyPeerAudioPolicy(entry: PeerConnectionEntry): void {
    if (!entry.audioEl) return;
    const ghostMuted = this.isPeerGhostMuted(entry.peerId);
    const silencedMuted = this.isPeerSilencedMuted(entry.peerId);
    entry.audioEl.volume = this.voiceVolume;
    entry.audioEl.muted =
      ghostMuted || silencedMuted || entry.locallyMuted || this.voiceVolume <= 0.001;
  }

  private applyAudioPolicies(): void {
    this.peers.forEach((entry) => this.applyPeerAudioPolicy(entry));
  }

  connectToPeers(peerIds: string[]): void {
    const selfIncluded = Boolean(this.myPlayerId && peerIds.includes(this.myPlayerId));
    const cleanIds = Array.from(
      new Set(
        peerIds.filter(
          (id) => typeof id === 'string' && id.trim().length > 0 && id !== this.myPlayerId
        )
      )
    );

    const activeSet = new Set(cleanIds);
    this.activeVoicePeerIds = activeSet;

    // Tear down peers that left voice
    for (const existingId of Array.from(this.peers.keys())) {
      if (!activeSet.has(existingId)) {
        this.disposePeer(existingId);
      }
    }

    if (!this.enabled && !selfIncluded) {
      this.syncPeerStatesMap();
      this.emitSnapshot();
      return;
    }

    if (!this.enabled && selfIncluded) {
      this.enabled = true;
      this.startMeterLoop();
    }

    for (const peerId of cleanIds) {
      if (!this.isPeerGhostMuted(peerId)) {
        this.ensurePeer(peerId);
      }
    }

    this.syncPeerStatesMap();
    this.emitSnapshot();
  }

  private ensurePeer(peerId: string): PeerConnectionEntry | null {
    if (!peerId || peerId === this.myPlayerId) return null;
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    if (typeof RTCPeerConnection === 'undefined') {
      return null;
    }

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const polite = this.myPlayerId ? this.myPlayerId < peerId : false;

    const entry: PeerConnectionEntry = {
      peerId,
      pc,
      polite,
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      pendingCandidates: [],
      sender: null,
      recvTransceiver: null,
      remoteStream: null,
      audioEl: null,
      sourceNode: null,
      analyser: null,
      analyserBuffer: null,
      muted: this.cachedPeerMuted.get(peerId) ?? this.peerStates[peerId]?.muted ?? true,
      connected: false,
      speaking: false,
      locallyMuted: this.locallyMutedPeers.has(peerId),
    };

    const localTrack = this.getProcessedTrack();
    const localStream = this.micDestination?.stream ?? this.rawMicStream;
    if (localTrack && localStream) {
      entry.sender = pc.addTrack(localTrack, localStream);
    } else {
      // Receive-only transceiver so peer audio still flows even without local mic
      try {
        entry.recvTransceiver = pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // Fallback when addTransceiver is unsupported in mock environments
      }
    }

    pc.onnegotiationneeded = async () => {
      if (!this.peers.has(peerId)) return;
      try {
        entry.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription) {
          this.emitSignal(peerId, 'offer', pc.localDescription);
        }
      } catch {
        // Ignore transient negotiation error
      } finally {
        entry.makingOffer = false;
      }
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate || !this.peers.has(peerId)) return;
      const candidateInit =
        typeof event.candidate.toJSON === 'function'
          ? event.candidate.toJSON()
          : event.candidate;
      this.emitSignal(peerId, 'ice-candidate', candidateInit);
    };

    pc.oniceconnectionstatechange = () => {
      if (!this.peers.has(peerId)) return;
      const state = pc.iceConnectionState;
      if (state === 'failed') {
        pc.restartIce?.();
      }
      entry.connected =
        state === 'connected' || state === 'completed' || pc.connectionState === 'connected';
      this.syncPeerStatesMap();
      this.emitSnapshot();
    };

    pc.onconnectionstatechange = () => {
      if (!this.peers.has(peerId)) return;
      const state = pc.connectionState;
      if (state === 'failed') {
        pc.restartIce?.();
      }
      entry.connected = state === 'connected';
      if (state === 'disconnected' || state === 'closed' || state === 'failed') {
        entry.speaking = false;
      }
      this.syncPeerStatesMap();
      this.emitSnapshot();
    };

    pc.ontrack = (event) => {
      if (!this.peers.has(peerId)) return;
      const stream = event.streams?.[0] ?? new MediaStream([event.track]);
      this.attachRemoteStream(entry, stream);
    };

    this.peers.set(peerId, entry);
    return entry;
  }

  private attachRemoteStream(entry: PeerConnectionEntry, stream: MediaStream): void {
    entry.remoteStream = stream;

    if (typeof document !== 'undefined') {
      if (!entry.audioEl) {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        audio.dataset.peerId = entry.peerId;
        document.body?.appendChild(audio);
        entry.audioEl = audio;
      }
      entry.audioEl.srcObject = stream;
      this.applyPeerAudioPolicy(entry);
      void entry.audioEl.play().catch(() => {});
    }

    const ctx = this.ensureAudioContext();
    if (ctx && stream.getAudioTracks().length > 0) {
      if (entry.sourceNode) {
        try {
          entry.sourceNode.disconnect();
        } catch {
          // Ignore
        }
        entry.sourceNode = null;
      }
      if (entry.analyser) {
        try {
          entry.analyser.disconnect();
        } catch {
          // Ignore
        }
        entry.analyser = null;
      }
      try {
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        entry.sourceNode = source;
        entry.analyser = analyser;
        entry.analyserBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      } catch {
        // Ignore if remote stream cannot be analyzed yet
      }
    }

    entry.connected = true;
    this.syncPeerStatesMap();
    this.emitSnapshot();
  }

  async handleSignal(
    fromPlayerId: string,
    type: 'offer' | 'answer' | 'ice-candidate',
    payload: unknown
  ): Promise<void> {
    if (!this.enabled) return;
    if (!fromPlayerId || fromPlayerId === this.myPlayerId || !payload) return;
    if (type !== 'offer' && type !== 'answer' && type !== 'ice-candidate') return;
    const isSenderInVoice =
      this.activeVoicePeerIds.has(fromPlayerId) ||
      Boolean(this.room?.voicePeerIds?.includes(fromPlayerId));
    if (!isSenderInVoice || this.isPeerGhostMuted(fromPlayerId)) return;

    const entry = this.ensurePeer(fromPlayerId);
    if (!entry) return;
    const pc = entry.pc;

    try {
      if (type === 'offer' || type === 'answer') {
        const description = payload as RTCSessionDescriptionInit;
        if (!description || !description.type) return;

        const readyForOffer =
          !entry.makingOffer &&
          (pc.signalingState === 'stable' || entry.isSettingRemoteAnswerPending);
        const offerCollision = description.type === 'offer' && !readyForOffer;

        entry.ignoreOffer = !entry.polite && offerCollision;
        if (entry.ignoreOffer) {
          return;
        }

        entry.isSettingRemoteAnswerPending = description.type === 'answer';

        try {
          await pc.setRemoteDescription(description);
        } catch {
          if (offerCollision && entry.polite && pc.signalingState !== 'stable') {
            await pc.setLocalDescription({ type: 'rollback' });
            await pc.setRemoteDescription(description);
          } else {
            throw new Error('Failed to apply remote description');
          }
        } finally {
          entry.isSettingRemoteAnswerPending = false;
        }

        // Flush any ICE candidates queued before remoteDescription arrived
        if (entry.pendingCandidates.length > 0 && pc.remoteDescription) {
          const queued = entry.pendingCandidates.splice(0, entry.pendingCandidates.length);
          for (const candidate of queued) {
            try {
              await pc.addIceCandidate(candidate);
            } catch {
              // Ignore stale candidate
            }
          }
        }

        if (description.type === 'offer') {
          await pc.setLocalDescription();
          if (pc.localDescription) {
            this.emitSignal(fromPlayerId, 'answer', pc.localDescription);
          }
        }
        return;
      }

      if (type === 'ice-candidate') {
        const candidate = payload as RTCIceCandidateInit;
        if (!pc.remoteDescription) {
          if (entry.pendingCandidates.length < MAX_PENDING_ICE_CANDIDATES) {
            entry.pendingCandidates.push(candidate);
          }
          return;
        }
        try {
          await pc.addIceCandidate(candidate);
        } catch (err) {
          if (!entry.ignoreOffer) {
            // Swallow non-fatal candidate error cleanly
            void err;
          }
        }
      }
    } catch {
      // Prevent unhandled promise rejections on transient signaling races
    }
  }

  updatePeerMicState(playerId: string, muted: boolean): void {
    if (!playerId || playerId === this.myPlayerId) return;
    this.cachedPeerMuted.set(playerId, muted);
    const entry = this.peers.get(playerId);
    if (entry) {
      entry.muted = muted;
      if (muted) {
        entry.speaking = false;
      }
      this.syncPeerStatesMap();
      this.emitSnapshot();
      return;
    }

    this.peerStates[playerId] = {
      muted,
      connected: this.peerStates[playerId]?.connected ?? false,
      speaking: false,
      locallyMuted: this.locallyMutedPeers.has(playerId),
    };
    if (muted) {
      delete this.speakingPeers[playerId];
    }
    this.emitSnapshot();
  }

  private disposePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    this.peers.delete(peerId);

    entry.pc.onnegotiationneeded = null;
    entry.pc.onicecandidate = null;
    entry.pc.oniceconnectionstatechange = null;
    entry.pc.onconnectionstatechange = null;
    entry.pc.ontrack = null;
    try {
      entry.pc.close();
    } catch {
      // Ignore
    }

    if (entry.sourceNode) {
      try {
        entry.sourceNode.disconnect();
      } catch {
        // Ignore
      }
    }
    if (entry.analyser) {
      try {
        entry.analyser.disconnect();
      } catch {
        // Ignore
      }
    }
    if (entry.audioEl) {
      try {
        entry.audioEl.pause();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
      } catch {
        // Ignore
      }
    }
    entry.pendingCandidates = [];
  }

  private disposePeers(): void {
    for (const peerId of Array.from(this.peers.keys())) {
      this.disposePeer(peerId);
    }
    this.peers.clear();
  }

  dispose(): void {
    if (this.enabled) {
      try {
        this.socket.emit('webrtc:leave_voice');
      } catch {
        // Ignore if socket closed
      }
    }
    this.disposePeers();
    this.teardownMicPipeline();
    this.stopMeterLoop();
    this.unbindDeviceChange();

    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;

    this.enabled = false;
    this.muted = true;
    this.micStatus = 'idle';
    this.micLevel = 0;
    this.activeVoicePeerIds.clear();
    this.cachedPeerMuted.clear();
    this.speakingPeers = {};
    this.peerStates = {};
    this.emitSnapshot();
  }
}

export { WebRTCVoiceService as WebRTCVoiceManager };
export const webrtcService = new WebRTCVoiceService();
export default webrtcService;
