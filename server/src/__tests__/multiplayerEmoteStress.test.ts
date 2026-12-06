import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Server, Socket } from 'socket.io';
import { GameEngine } from '../gameEngine.js';
import { RoomManager } from '../roomManager.js';
import { registerSocketHandlers } from '../socketHandlers.js';
import type { AuraEmoteId } from '../types.js';

type Handler = (...args: unknown[]) => void;

class MockSocket {
  id: string;
  handlers = new Map<string, Handler>();
  emitted: Array<{ event: string; payload: unknown }> = [];
  rooms = new Set<string>();

  constructor(id: string) {
    this.id = id;
  }

  on(event: string, fn: Handler): this {
    this.handlers.set(event, fn);
    return this;
  }

  emit(event: string, payload?: unknown): boolean {
    this.emitted.push({ event, payload });
    return true;
  }

  join(roomCode: string): void {
    this.rooms.add(roomCode);
  }

  leave(roomCode: string): void {
    this.rooms.delete(roomCode);
  }

  trigger(event: string, payload?: unknown, cb?: unknown): void {
    const fn = this.handlers.get(event);
    if (!fn) throw new Error(`Missing handler for ${event}`);
    if (cb !== undefined) {
      fn(payload, cb);
    } else {
      fn(payload);
    }
  }
}

class MockIo {
  socketsById = new Map<string, MockSocket>();
  connectionHandler: ((socket: Socket) => void) | null = null;
  roomEmits: Array<{ roomCode: string; event: string; payload: unknown }> = [];

  on(event: string, fn: (socket: Socket) => void): void {
    if (event === 'connection') {
      this.connectionHandler = fn;
    }
  }

  connect(socket: MockSocket): void {
    this.socketsById.set(socket.id, socket);
    this.connectionHandler?.(socket as unknown as Socket);
  }

  to(target: string) {
    return {
      emit: (event: string, payload?: unknown) => {
        if (this.socketsById.has(target)) {
          this.socketsById.get(target)!.emit(event, payload);
          return;
        }
        this.roomEmits.push({ roomCode: target, event, payload });
        for (const s of this.socketsById.values()) {
          if (s.rooms.has(target)) {
            s.emit(event, payload);
          }
        }
      },
    };
  }

  emit(_event: string, _payload?: unknown): void {
    // no-op for global room:public_list in test
  }
}

const activeEngines: Array<{ ge: GameEngine; roomCode: string }> = [];

afterEach(() => {
  vi.useRealTimers();
  while (activeEngines.length > 0) {
    const item = activeEngines.pop();
    if (item) item.ge.disposeRoomByCode(item.roomCode);
  }
});

const SKIN_AND_EMOTE_PAIRS: Array<{ skin: string; emote: AuraEmoteId }> = [
  { skin: 'piccolo', emote: 'piccolo_special_beam' },
  { skin: 'gohan', emote: 'gohan_beast_cannon' },
  { skin: 'gojo', emote: 'gojo_infinite_void' },
  { skin: 'uchiha', emote: 'uchiha_susanoo' },
  { skin: 'sung_jin_woo', emote: 'sjw_arise_shadow' },
  { skin: 'aizen', emote: 'aizen_kurohitsugi' },
  { skin: 'jotaro', emote: 'jotaro_star_platinum' },
  { skin: 'batman', emote: 'batman_dark_knight' },
  { skin: 'kurumi_tokisaki', emote: 'kurumi_zafkiel_time' },
  { skin: 'megumin', emote: 'megumin_explosion' },
  { skin: 'saber_artoria', emote: 'saber_excalibur_oath' },
  { skin: 'raiden_shogun', emote: 'raiden_musou_slash' },
  { skin: 'frieren', emote: 'frieren_zoltraak' },
  { skin: 'makima', emote: 'makima_bang' },
  { skin: 'asuna_yuuki', emote: 'asuna_starburst_flash' },
  { skin: 'yor_forger', emote: 'yor_thorn_dance' },
];

describe('Multi-player simultaneous emote/skill stress & delta isolation', () => {
  it('handles 16 players firing signature skills simultaneously with delta broadcasts and auto-expire', () => {
    vi.useFakeTimers();
    const io = new MockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
    registerSocketHandlers(io as unknown as Server, rm, ge);

    const sockets: MockSocket[] = [];
    const host = new MockSocket('sock-p1');
    io.connect(host);
    sockets.push(host);

    let roomCode = '';
    host.trigger(
      'room:create',
      { playerName: 'Player1', appearance: { characterSkin: SKIN_AND_EMOTE_PAIRS[0].skin } },
      (res: { ok: boolean; roomCode?: string }) => {
        expect(res.ok).toBe(true);
        roomCode = res.roomCode ?? '';
      }
    );
    activeEngines.push({ ge, roomCode });

    for (let i = 2; i <= 16; i++) {
      const s = new MockSocket(`sock-p${i}`);
      io.connect(s);
      s.trigger(
        'room:join',
        {
          roomCode,
          playerName: `Player${i}`,
          appearance: { characterSkin: SKIN_AND_EMOTE_PAIRS[i - 1].skin },
        },
        (res: { ok: boolean }) => {
          expect(res.ok).toBe(true);
        }
      );
      sockets.push(s);
    }

    const room = rm.getRoom(roomCode)!;
    expect(room.players.length).toBe(16);

    // Clear prior room emits before simultaneous 16-player skill burst
    io.roomEmits = [];

    // All 16 players fire different Signature Ultimates simultaneously
    const acks: Array<{ ok: boolean }> = [];
    sockets.forEach((s, idx) => {
      s.trigger(
        'room:set_aura_state',
        { auraEmote: SKIN_AND_EMOTE_PAIRS[idx].emote },
        (res: { ok: boolean }) => {
          acks.push(res);
        }
      );
    });

    expect(acks.length).toBe(16);
    expect(acks.every((a) => a.ok)).toBe(true);

    // Every player keeps their own skill independently (no overwrite)
    room.players.forEach((p, idx) => {
      expect(p.appearance.auraEmote).toBe(SKIN_AND_EMOTE_PAIRS[idx].emote);
    });

    // Server emitted 16 lightweight room:player_aura deltas and ZERO full room:state broadcasts
    const deltaEmits = io.roomEmits.filter((e) => e.event === 'room:player_aura');
    const fullStateEmits = io.roomEmits.filter((e) => e.event === 'room:state');
    expect(deltaEmits.length).toBe(16);
    expect(fullStateEmits.length).toBe(0);

    // Advance 9.6s -> all 16 signature Ultimates auto-expire cleanly back to 'none'
    io.roomEmits = [];
    vi.advanceTimersByTime(9600);
    for (const p of room.players) {
      expect(p.appearance.auraEmote).toBe('none');
    }
    const expireDeltas = io.roomEmits.filter((e) => e.event === 'room:player_aura');
    expect(expireDeltas.length).toBe(16);
  });

  it('keeps universal loop emotes active past 9.6s and rate-limits single-socket spam without affecting peers', () => {
    vi.useFakeTimers();
    const io = new MockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
    registerSocketHandlers(io as unknown as Server, rm, ge);

    const s1 = new MockSocket('sock-loop-1');
    const s2 = new MockSocket('sock-loop-2');
    io.connect(s1);
    io.connect(s2);

    let roomCode = '';
    s1.trigger('room:create', { playerName: 'LoopA' }, (res: { ok: boolean; roomCode?: string }) => {
      roomCode = res.roomCode ?? '';
    });
    activeEngines.push({ ge, roomCode });
    s2.trigger('room:join', { roomCode, playerName: 'LoopB' }, () => {});

    // s1 starts a universal loop emote ('swag_walk')
    s1.trigger('room:set_aura_state', { auraEmote: 'swag_walk' }, (res: { ok: boolean }) => {
      expect(res.ok).toBe(true);
    });
    vi.advanceTimersByTime(10000);
    const room = rm.getRoom(roomCode)!;
    expect(room.players[0].appearance.auraEmote).toBe('swag_walk');

    // s1 spams 25 times in 1 tick -> rate limiter blocks excess while s2 still succeeds
    let s1Rejected = 0;
    for (let i = 0; i < 25; i++) {
      s1.trigger('room:set_aura_state', { auraEmote: 'piccolo_flex' }, (res: { ok: boolean }) => {
        if (!res.ok) s1Rejected += 1;
      });
    }
    expect(s1Rejected).toBeGreaterThan(0);

    let s2Ok = false;
    s2.trigger('room:set_aura_state', { auraEmote: 'gojo_infinite_void' }, (res: { ok: boolean }) => {
      s2Ok = res.ok;
    });
    expect(s2Ok).toBe(true);
  });
});
