import { describe, it, expect, afterEach, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { RoomManager } from '../roomManager.js';
import { GameEngine } from '../gameEngine.js';
import { registerSocketHandlers } from '../socketHandlers.js';
import { MAX_PLAYERS } from '../constants.js';
import type { PublicRoomState, PublicRoomSummary } from '../types.js';

interface EmittedEvent {
  event: string;
  payload: unknown;
}

interface MockSocket {
  id: string;
  received: EmittedEvent[];
  joinedRooms: Set<string>;
  on: (event: string, fn: (...args: unknown[]) => void) => EventEmitter;
  join: (roomCode: string) => void;
  leave: (roomCode: string) => void;
  emit: (event: string, payload: unknown) => void;
  to: (roomCode: string) => { emit: (event: string, payload: unknown) => void };
  trigger: (event: string, ...args: unknown[]) => void;
}

function createMockIo() {
  const connectionListeners: Array<(socket: MockSocket) => void> = [];
  const roomSockets = new Map<string, Set<string>>();
  const socketsById = new Map<string, MockSocket>();
  const globalBroadcasts: EmittedEvent[] = [];

  function addToRoom(roomCode: string, socketId: string) {
    let members = roomSockets.get(roomCode);
    if (!members) {
      members = new Set<string>();
      roomSockets.set(roomCode, members);
    }
    members.add(socketId);
  }

  function removeFromRoom(roomCode: string, socketId: string) {
    roomSockets.get(roomCode)?.delete(socketId);
  }

  const io = {
    on(event: string, fn: (socket: MockSocket) => void) {
      if (event === 'connection') {
        connectionListeners.push(fn);
      }
    },
    emit(event: string, payload: unknown) {
      globalBroadcasts.push({ event, payload });
      for (const sock of socketsById.values()) {
        sock.received.push({ event, payload });
      }
    },
    to(target: string) {
      return {
        emit(event: string, payload: unknown) {
          const direct = socketsById.get(target);
          if (direct) {
            direct.received.push({ event, payload });
          } else {
            const members = roomSockets.get(target) ?? new Set<string>();
            for (const sid of members) {
              socketsById.get(sid)?.received.push({ event, payload });
            }
          }
        },
      };
    },
  };

  function connectSocket(id: string): MockSocket {
    const emitter = new EventEmitter();
    const received: EmittedEvent[] = [];
    const joinedRooms = new Set<string>();
    const socket: MockSocket = {
      id,
      received,
      joinedRooms,
      on: emitter.on.bind(emitter),
      join(roomCode: string) {
        joinedRooms.add(roomCode);
        addToRoom(roomCode, id);
      },
      leave(roomCode: string) {
        joinedRooms.delete(roomCode);
        removeFromRoom(roomCode, id);
      },
      emit(event: string, payload: unknown) {
        received.push({ event, payload });
      },
      to(roomCode: string) {
        return {
          emit(event: string, payload: unknown) {
            const members = roomSockets.get(roomCode) ?? new Set<string>();
            for (const sid of members) {
              if (sid !== id) {
                socketsById.get(sid)?.received.push({ event, payload });
              }
            }
          },
        };
      },
      trigger(event: string, ...args: unknown[]) {
        emitter.emit(event, ...args);
      },
    };
    socketsById.set(id, socket);
    for (const fn of connectionListeners) {
      fn(socket);
    }
    return socket;
  }

  return { io, connectSocket, globalBroadcasts };
}

const activeRooms: Array<{ engine: GameEngine; roomCode: string }> = [];

afterEach(() => {
  vi.useRealTimers();
  while (activeRooms.length > 0) {
    const item = activeRooms.pop();
    if (item) {
      item.engine.disposeRoomByCode(item.roomCode);
    }
  }
});

describe('Public & Private Room Management', () => {
  it('defaults isPublic to false and generates default roomName when omitted', () => {
    const rm = new RoomManager();
    const { room } = rm.createRoom({
      socketId: 's1',
      playerName: 'Minh',
    });

    expect(room.isPublic).toBe(false);
    expect(room.roomName).toBe('Phòng của Minh');
    expect(typeof room.createdAt).toBe('number');
    expect(rm.listPublicRooms()).toEqual([]);

    const pubState = rm.getPublicRoomState(room);
    expect(pubState.isPublic).toBe(false);
    expect(pubState.roomName).toBe('Phòng của Minh');
  });

  it('lists only public lobby rooms sorted newest first and strictly excludes private rooms', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));

    const rm = new RoomManager();
    const { room: privateRoom } = rm.createRoom({
      socketId: 'p_priv',
      playerName: 'An',
      isPublic: false,
      roomName: 'Phòng Bí Mật',
    });

    vi.advanceTimersByTime(1000);
    const { room: pubOld } = rm.createRoom({
      socketId: 'p_pub1',
      playerName: 'Bình',
      isPublic: true,
      roomName: '  Hội   Sói   Đêm  ',
    });

    vi.advanceTimersByTime(1000);
    const longName = 'Phòng Siêu Dài Vượt Quá Giới Hạn Bốn Mươi Ký Tự Này Sẽ Bị Cắt';
    const { room: pubNew } = rm.createRoom({
      socketId: 'p_pub2',
      playerName: 'Chi',
      isPublic: true,
      roomName: longName,
    });

    const listed = rm.listPublicRooms();
    expect(listed).toHaveLength(2);
    expect(listed.some((r) => r.code === privateRoom.roomCode)).toBe(false);

    // Newest first
    expect(listed[0]).toEqual({
      code: pubNew.roomCode,
      roomName: longName.slice(0, 40).trim(),
      hostName: 'Chi',
      playerCount: 1,
      maxPlayers: MAX_PLAYERS,
      phase: 'LOBBY',
      isPublic: true,
      createdAt: pubNew.createdAt,
    });

    expect(listed[1]).toEqual({
      code: pubOld.roomCode,
      roomName: 'Hội Sói Đêm',
      hostName: 'Bình',
      playerCount: 1,
      maxPlayers: MAX_PLAYERS,
      phase: 'LOBBY',
      isPublic: true,
      createdAt: pubOld.createdAt,
    });
  });

  it('setRoomVisibility toggles public <-> private, updates roomName, and rejects non-host', () => {
    const rm = new RoomManager();
    const { room, player: host } = rm.createRoom({
      socketId: 'host',
      playerName: 'HostA',
    });
    const { player: guest } = rm.joinRoom({
      roomCode: room.roomCode,
      socketId: 'guest',
      playerName: 'GuestB',
    });

    expect(() =>
      rm.setRoomVisibility(room.roomCode, guest.id, true, 'Hack Name')
    ).toThrow();
    expect(room.isPublic).toBe(false);
    expect(rm.listPublicRooms()).toHaveLength(0);

    // Host switches to public with custom name
    rm.setRoomVisibility(room.roomCode, host.id, true, 'Đêm Nguyệt Thực');
    expect(room.isPublic).toBe(true);
    expect(room.roomName).toBe('Đêm Nguyệt Thực');
    expect(rm.listPublicRooms()).toHaveLength(1);
    expect(rm.listPublicRooms()[0].roomName).toBe('Đêm Nguyệt Thực');
    expect(rm.getPublicRoomState(room).isPublic).toBe(true);
    expect(rm.getPublicRoomState(room).roomName).toBe('Đêm Nguyệt Thực');

    // Host switches back to private without changing roomName
    rm.setRoomVisibility(room.roomCode, host.id, false);
    expect(room.isPublic).toBe(false);
    expect(room.roomName).toBe('Đêm Nguyệt Thực');
    expect(rm.listPublicRooms()).toHaveLength(0);

    // Host switches back to public with whitespace-only name -> resets to fallback
    rm.setRoomVisibility(room.roomCode, host.id, true, '   ');
    expect(room.roomName).toBe('Phòng của HostA');
    expect(rm.listPublicRooms()).toHaveLength(1);
  });

  it('removes public room from listPublicRooms() when game starts and restores on playAgain', () => {
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });

    const { room, player: host } = rm.createRoom({
      socketId: 'host_start',
      playerName: 'HostStart',
      isPublic: true,
      roomName: 'Ván Chuẩn',
    });
    activeRooms.push({ engine: ge, roomCode: room.roomCode });

    for (let i = 0; i < 4; i += 1) {
      rm.addBot(room.roomCode, host.id);
    }

    expect(rm.listPublicRooms()).toHaveLength(1);
    expect(rm.listPublicRooms()[0].playerCount).toBe(5);

    ge.startGame(room, host.id);
    expect(room.phase).not.toBe('LOBBY');
    expect(rm.listPublicRooms()).toHaveLength(0);
    expect(() =>
      rm.setRoomVisibility(room.roomCode, host.id, false)
    ).toThrow();

    room.phase = 'GAME_OVER';
    ge.playAgain(room, host.id);
    expect(room.phase).toBe('LOBBY');
    expect(rm.listPublicRooms()).toHaveLength(1);
  });

  it('socket handlers broadcast room:public_list on create, list_public, update_visibility, join, bots, leave/delete, and game:start', () => {
    const { io, connectSocket, globalBroadcasts } = createMockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });
    registerSocketHandlers(io as never, rm, ge);

    const browser = connectSocket('browser');
    const hostSock = connectSocket('host_sock');
    const guestSock = connectSocket('guest_sock');

    // Create private room -> no public room listed
    let privCode = '';
    guestSock.trigger(
      'room:create',
      { playerName: 'PrivHost' },
      (res: { ok: boolean; roomCode: string }) => {
        expect(res.ok).toBe(true);
        privCode = res.roomCode;
      }
    );
    activeRooms.push({ engine: ge, roomCode: privCode });
    expect(rm.listPublicRooms()).toHaveLength(0);

    // Create public room -> broadcasts room:public_list
    globalBroadcasts.length = 0;
    let pubCode = '';
    hostSock.trigger(
      'room:create',
      { playerName: 'PubHost', isPublic: true, roomName: 'Sảnh Công Khai' },
      (res: { ok: boolean; roomCode: string }) => {
        expect(res.ok).toBe(true);
        pubCode = res.roomCode;
      }
    );
    activeRooms.push({ engine: ge, roomCode: pubCode });

    const createBroadcast = globalBroadcasts.find(
      (e) => e.event === 'room:public_list'
    );
    expect(createBroadcast).toBeDefined();
    expect(createBroadcast?.payload as PublicRoomSummary[]).toHaveLength(1);
    expect((createBroadcast?.payload as PublicRoomSummary[])[0]).toMatchObject({
      code: pubCode,
      roomName: 'Sảnh Công Khai',
      hostName: 'PubHost',
      playerCount: 1,
      isPublic: true,
    });

    // Browser queries room:list_public via emit & callback
    browser.received.length = 0;
    let listAck: { ok: boolean; rooms: PublicRoomSummary[] } | undefined;
    browser.trigger(
      'room:list_public',
      (res: { ok: boolean; rooms: PublicRoomSummary[] }) => {
        listAck = res;
      }
    );
    expect(listAck?.ok).toBe(true);
    expect(listAck?.rooms).toHaveLength(1);
    expect(listAck?.rooms[0].code).toBe(pubCode);
    expect(
      browser.received.some(
        (e) =>
          e.event === 'room:public_list' &&
          (e.payload as PublicRoomSummary[]).length === 1
      )
    ).toBe(true);

    // Guest leaves private room and joins public room -> broadcasts updated playerCount
    globalBroadcasts.length = 0;
    guestSock.trigger('room:join', {
      roomCode: pubCode,
      playerName: 'GuestOne',
    });
    const joinList = globalBroadcasts[globalBroadcasts.length - 1]
      ?.payload as PublicRoomSummary[];
    expect(joinList).toHaveLength(1);
    expect(joinList[0].playerCount).toBe(2);

    // Non-host rejected on room:update_visibility (ack cb receives error without duplicate error:toast)
    guestSock.received.length = 0;
    let nonHostAck: { ok: boolean; error?: string } | undefined;
    guestSock.trigger(
      'room:update_visibility',
      { isPublic: false, roomName: 'No' },
      (res: { ok: boolean; error?: string }) => {
        nonHostAck = res;
      }
    );
    expect(nonHostAck?.ok).toBe(false);
    expect(guestSock.received.some((e) => e.event === 'error:toast')).toBe(
      false
    );

    // Without ack cb, error:toast IS emitted
    guestSock.trigger('room:update_visibility', { isPublic: false, roomName: 'No' });
    expect(guestSock.received.some((e) => e.event === 'error:toast')).toBe(
      true
    );

    // Host toggles visibility to private -> room:state updated AND room:public_list becomes []
    globalBroadcasts.length = 0;
    hostSock.received.length = 0;
    let hostVisAck: { ok: boolean } | undefined;
    hostSock.trigger(
      'room:update_visibility',
      { isPublic: false, roomName: 'Phòng Kín' },
      (res: { ok: boolean }) => {
        hostVisAck = res;
      }
    );
    expect(hostVisAck?.ok).toBe(true);
    const latestHostState = [...hostSock.received]
      .reverse()
      .find((e) => e.event === 'room:state')?.payload as
      | PublicRoomState
      | undefined;
    expect(latestHostState?.isPublic).toBe(false);
    expect(latestHostState?.roomName).toBe('Phòng Kín');
    expect(
      globalBroadcasts.find((e) => e.event === 'room:public_list')?.payload
    ).toEqual([]);

    // Host toggles back to public, adds 3 bots, then starts game -> removed on start
    hostSock.trigger('room:update_visibility', { isPublic: true });
    globalBroadcasts.length = 0;
    hostSock.trigger('room:add_bot');
    hostSock.trigger('room:add_bot');
    hostSock.trigger('room:add_bot');
    const afterBots = globalBroadcasts[globalBroadcasts.length - 1]
      ?.payload as PublicRoomSummary[];
    expect(afterBots[0].playerCount).toBe(5);

    // Removing a bot broadcasts updated playerCount, then adding back keeps 5
    const botId = rm.getRoom(pubCode)!.players.find((p) => p.isBot)!.id;
    globalBroadcasts.length = 0;
    hostSock.trigger('room:remove_bot', { botId });
    const afterRemoveBot = globalBroadcasts[globalBroadcasts.length - 1]
      ?.payload as PublicRoomSummary[];
    expect(afterRemoveBot[0].playerCount).toBe(4);
    hostSock.trigger('room:add_bot');

    globalBroadcasts.length = 0;
    hostSock.trigger('game:start');
    const afterStart = globalBroadcasts.find(
      (e) => e.event === 'room:public_list'
    )?.payload as PublicRoomSummary[];
    expect(afterStart).toEqual([]);

    // Returning to lobby via game:play_again restores room in room:public_list
    const activePubRoom = rm.getRoom(pubCode)!;
    activePubRoom.phase = 'GAME_OVER';
    globalBroadcasts.length = 0;
    hostSock.trigger('game:play_again');
    const afterPlayAgain = globalBroadcasts.find(
      (e) => e.event === 'room:public_list'
    )?.payload as PublicRoomSummary[];
    expect(afterPlayAgain).toHaveLength(1);
    expect(afterPlayAgain[0].code).toBe(pubCode);

    // Host leaving in lobby transfers host and broadcasts updated hostName & count
    globalBroadcasts.length = 0;
    hostSock.trigger('room:leave');
    const afterHostLeave = globalBroadcasts.find(
      (e) => e.event === 'room:public_list'
    )?.payload as PublicRoomSummary[];
    expect(afterHostLeave).toHaveLength(1);
    expect(afterHostLeave[0].hostName).toBe('GuestOne');
    expect(afterHostLeave[0].playerCount).toBe(4);

    // Remaining human leaving deletes room (bots alone don't keep it) and removes from public list
    globalBroadcasts.length = 0;
    guestSock.trigger('room:leave');
    expect(rm.getRoom(pubCode)).toBeUndefined();
    const afterGuestLeave = globalBroadcasts.find(
      (e) => e.event === 'room:public_list'
    )?.payload as PublicRoomSummary[];
    expect(afterGuestLeave).toEqual([]);

    // Create another public room and verify disconnect empties & removes it from public list
    let pubCode2 = '';
    const tempSock = connectSocket('temp_sock');
    tempSock.trigger(
      'room:create',
      { playerName: 'TempHost', isPublic: true },
      (res: { roomCode: string }) => {
        pubCode2 = res.roomCode;
      }
    );
    activeRooms.push({ engine: ge, roomCode: pubCode2 });
    expect(rm.listPublicRooms()).toHaveLength(1);

    globalBroadcasts.length = 0;
    tempSock.trigger('disconnect');
    expect(rm.getRoom(pubCode2)).toBeUndefined();
    expect(
      globalBroadcasts.find((e) => e.event === 'room:public_list')?.payload
    ).toEqual([]);
  });
});
