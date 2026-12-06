import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../gameEngine.js';
import { RoomManager } from '../roomManager.js';
import type { PlayerState } from '../types.js';

const activeRooms: Array<{ engine: GameEngine; roomCode: string }> = [];

afterEach(() => {
  vi.useRealTimers();
  while (activeRooms.length > 0) {
    const item = activeRooms.pop();
    if (item) item.engine.disposeRoomByCode(item.roomCode);
  }
});

function setupDiscussionRoom(humanCount: number, botCount: number) {
  const rm = new RoomManager();
  const ge = new GameEngine({ roomManager: rm, fastTestMode: false });

  const { room, player: host } = rm.createRoom({
    socketId: 'sock-host',
    playerName: 'Host',
  });
  activeRooms.push({ engine: ge, roomCode: room.roomCode });

  const humans = [host];
  for (let i = 2; i <= humanCount; i++) {
    const joined = rm.joinRoom({
      roomCode: room.roomCode,
      socketId: `sock-h${i}`,
      playerName: `Human${i}`,
    });
    humans.push(joined.player);
  }
  for (let b = 0; b < botCount; b++) {
    rm.addBot(room.roomCode, host.id);
  }

  for (const p of room.players) {
    p.isAlive = true;
    p.role = 'VILLAGER';
  }
  room.dayNumber = 1;
  room.activeEvent = null;
  room.settings.discussionTimeSec = 90;
  room.settings.votingTimeSec = 45;

  // Enter DAY_DISCUSSION cleanly without random day events interfering
  room.phase = 'DAY_DISCUSSION';
  room.skipDiscussionVotes = new Set();

  const bots = room.players.filter((p: PlayerState) => p.isBot);
  return { ge, rm, room, humans, bots };
}

describe('Human-only 2/3 skipDiscussion rules (bots excluded)', () => {
  it('skips immediately when 1 living human votes in a room with 5 bots', () => {
    const { ge, room, humans } = setupDiscussionRoom(1, 5);
    expect(room.players.length).toBe(6);

    ge.skipDiscussion(room, humans[0].id);
    expect(room.phase).toBe('DAY_VOTING');
  });

  it('requires ceil(3 * 2 / 3) = 2 votes for 3 living humans + 4 bots and supports toggle cancel', () => {
    const { ge, room, humans } = setupDiscussionRoom(3, 4);

    // 1st vote: 1/2 -> stays in DAY_DISCUSSION
    ge.skipDiscussion(room, humans[0].id);
    expect(room.phase).toBe('DAY_DISCUSSION');
    expect(room.skipDiscussionVotes.size).toBe(1);

    // Toggle cancel by same human: 0/2 -> stays in DAY_DISCUSSION
    ge.skipDiscussion(room, humans[0].id);
    expect(room.phase).toBe('DAY_DISCUSSION');
    expect(room.skipDiscussionVotes.size).toBe(0);

    // Re-vote + 2nd human vote: 2/2 -> skips to DAY_VOTING
    ge.skipDiscussion(room, humans[0].id);
    expect(room.phase).toBe('DAY_DISCUSSION');
    ge.skipDiscussion(room, humans[1].id);
    expect(room.phase).toBe('DAY_VOTING');
  });

  it('requires ceil(4 * 2 / 3) = 3 votes for 4 living humans + 2 bots', () => {
    const { ge, room, humans } = setupDiscussionRoom(4, 2);

    ge.skipDiscussion(room, humans[0].id);
    ge.skipDiscussion(room, humans[1].id);
    expect(room.phase).toBe('DAY_DISCUSSION');
    expect(room.skipDiscussionVotes.size).toBe(2);

    ge.skipDiscussion(room, humans[2].id);
    expect(room.phase).toBe('DAY_VOTING');
  });

  it('rejects bots attempting to vote skipDiscussion', () => {
    const { ge, room, bots } = setupDiscussionRoom(2, 4);

    expect(() => ge.skipDiscussion(room, bots[0].id)).toThrow();
    expect(room.skipDiscussionVotes.size).toBe(0);
    expect(room.phase).toBe('DAY_DISCUSSION');
  });

  it('auto-skips DAY_DISCUSSION when all human players are dead (only bots alive)', () => {
    vi.useFakeTimers();
    const { ge, room, humans } = setupDiscussionRoom(1, 5);
    humans[0].isAlive = false;

    // Disable random day events for deterministic test
    room.settings.rules.eventsEnabled = false;
    room.settings.eventFrequency = 'OFF';
    ge.startDayDiscussion(room);
    expect(room.phase).toBe('DAY_DISCUSSION');

    vi.advanceTimersByTime(2100);
    expect(room.phase).toBe('DAY_VOTING');
  });
});
