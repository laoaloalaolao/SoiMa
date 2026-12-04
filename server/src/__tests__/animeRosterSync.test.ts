import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AURA_EMOTES,
  CHARACTER_SKINS,
  DUAL_FORM_SKINS,
  EMOTE_CHARACTER_BINDINGS,
  FORM_TOGGLE_EMOTE_TO_SKIN,
  isDualFormSkin,
} from '../constants.js';
import { GameEngine } from '../gameEngine.js';
import { RoomManager } from '../roomManager.js';
import { isWolfPackMember } from '../roles.js';
import { registerSocketHandlers } from '../socketHandlers.js';
import type {
  AuraEmoteId,
  CharacterSkinId,
  PublicRoomState,
} from '../types.js';

const EXISTING_SKINS = new Set<CharacterSkinId>([
  'none',
  'piccolo',
  'uchiha',
  'sung_jin_woo',
  'gohan',
  'batman',
  'gojo',
  'jotaro',
  'aizen',
]);

const EXPECTED_ANIME_SKINS: CharacterSkinId[] = [
  'kurumi_tokisaki',
  'rimuru_tempest',
  'nezuko_kamado',
  'rem',
  'zero_two',
  'hatsune_miku',
  'megumin',
  'saber_artoria',
  'makima',
  'raiden_shogun',
  'yor_forger',
  'frieren',
  'asuna_yuuki',
  'hu_tao',
  'astolfo',
];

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

  return { io, connectSocket, roomSockets };
}

function getLatestRoomState(socket: MockSocket): PublicRoomState | undefined {
  for (let i = socket.received.length - 1; i >= 0; i -= 1) {
    if (socket.received[i].event === 'room:state') {
      return socket.received[i].payload as PublicRoomState;
    }
  }
  return undefined;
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

function driveHumanHostAndBotsToGameOver(
  ge: GameEngine,
  room: ReturnType<RoomManager['createRoom']>['room'],
  hostId: string,
) {
  const host = room.players.find((p) => p.id === hostId)!;
  let steps = 0;
  while (room.phase !== 'GAME_OVER' && steps < 6000) {
    steps += 1;

    if (room.phase === 'DAY_DISCUSSION' && host.isAlive && !room.skipDiscussionVotes.has(host.id)) {
      if (room.activeEvent?.id !== 'SILENT_DAWN') {
        try {
          ge.skipDiscussion(room, host.id);
        } catch {
          // ignore
        }
      }
    } else if (room.phase === 'DAY_VOTING' && host.isAlive && !room.dayVotes.has(host.id)) {
      const target = room.players.find((p) => p.isAlive && p.id !== host.id);
      ge.handleDayVote(room, host.id, target ? target.id : 'SKIP');
    } else if (room.phase === 'HUNTER_SHOT' && room.pendingHunter?.hunterId === host.id) {
      const target = room.players.find((p) => p.isAlive && p.id !== host.id);
      ge.handleHunterShot(room, host.id, target ? target.id : null);
    } else {
      const prompt = ge.getPrivateState(room, host.id).nightPrompt;
      if (prompt && prompt.active && !prompt.submitted) {
        const livingOthers = room.players.filter((p) => p.isAlive && p.id !== host.id);
        const deadPlayers = room.players.filter((p) => !p.isAlive);
        try {
          if (room.phase === 'NIGHT_CUPID' && livingOthers.length >= 2) {
            ge.handleCupidLink(room, host.id, [livingOthers[0].id, livingOthers[1].id]);
          } else if (room.phase === 'NIGHT_BODYGUARD') {
            const cand = livingOthers.find((p) => p.id !== host.lastProtectedId) ?? livingOthers[0];
            if (cand) ge.handleBodyguardProtect(room, host.id, cand.id);
          } else if (room.phase === 'NIGHT_SILENCER') {
            const cand = livingOthers.find((p) => p.id !== host.lastSilencedId) ?? livingOthers[0];
            if (cand) ge.handleSilencerMute(room, host.id, cand.id);
          } else if (room.phase === 'NIGHT_WEREWOLF') {
            const nonWolf = livingOthers.find((p) => !isWolfPackMember(p));
            if (nonWolf) ge.handleWerewolfVote(room, host.id, nonWolf.id);
          } else if (room.phase === 'NIGHT_ALPHA_WOLF') {
            ge.handleAlphaWolfCurse(room, host.id, false, null);
          } else if (room.phase === 'NIGHT_WHITE_WOLF') {
            ge.handleWhiteWolfBite(room, host.id, livingOthers[0]?.id ?? null);
          } else if (room.phase === 'NIGHT_WITCH') {
            ge.handleWitchAction(room, host.id, { save: false });
          } else if (room.phase === 'NIGHT_SERIAL_KILLER' && livingOthers[0]) {
            ge.handleSerialKillerKill(room, host.id, livingOthers[0].id);
          } else if (room.phase === 'NIGHT_ARSONIST') {
            const undoused = livingOthers.find((p) => !room.dousedPlayerIds.includes(p.id));
            if (undoused) {
              ge.handleArsonistAction(room, host.id, { action: 'DOUSE', targetId: undoused.id });
            } else {
              ge.handleArsonistAction(room, host.id, { action: 'IGNITE' });
            }
          } else if (room.phase === 'NIGHT_PIPER') {
            const uncharmed = livingOthers.filter((p) => !room.charmedPlayerIds.includes(p.id));
            if (uncharmed.length > 0) {
              ge.handlePiperCharm(room, host.id, uncharmed.slice(0, 2).map((p) => p.id));
            }
          } else if (room.phase === 'NIGHT_MEDIUM' && deadPlayers[0]) {
            ge.handleMediumInspect(room, host.id, deadPlayers[0].id);
          } else if (room.phase === 'NIGHT_SEER' && livingOthers[0]) {
            ge.handleSeerInspect(room, host.id, livingOthers[0].id);
          } else if (room.phase === 'NIGHT_DETECTIVE' && livingOthers.length >= 2) {
            ge.handleDetectiveInspect(room, host.id, [livingOthers[0].id, livingOthers[1].id]);
          }
        } catch {
          // ignore
        }
      }
    }

    vi.advanceTimersByTime(500);
  }
  return steps;
}

describe('Anime Character Roster, Exclusive Emotes & Dual-Form Multiplayer Sync', () => {
  it('registers >= 12 new female/anime characters with bound exclusive emotes and dual-form metadata', () => {
    const newSkins = CHARACTER_SKINS.filter((skin) => !EXISTING_SKINS.has(skin));
    expect(newSkins.length).toBeGreaterThanOrEqual(12);
    expect(newSkins.length).toBe(15);

    for (const skin of EXPECTED_ANIME_SKINS) {
      expect(CHARACTER_SKINS).toContain(skin);

      const boundEmotes = Object.entries(EMOTE_CHARACTER_BINDINGS)
        .filter(([, ownerSkin]) => ownerSkin === skin)
        .map(([emoteId]) => emoteId as AuraEmoteId);

      const nonToggleBoundEmotes = boundEmotes.filter(
        (emoteId) => !FORM_TOGGLE_EMOTE_TO_SKIN[emoteId],
      );
      expect(nonToggleBoundEmotes.length).toBeGreaterThanOrEqual(1);

      for (const emoteId of boundEmotes) {
        expect(AURA_EMOTES).toContain(emoteId);
      }
    }

    // Dual-form skins: kurumi_tokisaki, rimuru_tempest, nezuko_kamado
    const dualSkinIds: CharacterSkinId[] = ['kurumi_tokisaki', 'rimuru_tempest', 'nezuko_kamado'];
    for (const skin of dualSkinIds) {
      expect(isDualFormSkin(skin)).toBe(true);
      const meta = DUAL_FORM_SKINS[skin as keyof typeof DUAL_FORM_SKINS];
      expect(meta.forms).toHaveLength(2);
      expect(FORM_TOGGLE_EMOTE_TO_SKIN[meta.toggleEmote]).toBe(skin);
      expect(EMOTE_CHARACTER_BINDINGS[meta.toggleEmote]).toBe(skin);
    }

    // Single-form skins are not marked dual-form
    expect(isDualFormSkin('none')).toBe(false);
    expect(isDualFormSkin('piccolo')).toBe(false);
    expect(isDualFormSkin('rem')).toBe(false);
    expect(isDualFormSkin('zero_two')).toBe(false);
  });

  it('rejects unauthorized exclusive and form-toggle emotes in sanitizeAppearance, updateAppearance, and updateAuraState without flipping characterForm', () => {
    const rm = new RoomManager();

    // 1. sanitizeAppearance strips unauthorized character-bound emotes
    for (const [emoteId, ownerSkin] of Object.entries(EMOTE_CHARACTER_BINDINGS)) {
      const wrongSkin: CharacterSkinId = ownerSkin === 'rem' ? 'zero_two' : 'rem';

      const sanitizedWrong = rm.sanitizeAppearance({
        characterSkin: wrongSkin,
        auraEmote: emoteId as AuraEmoteId,
      });
      expect(sanitizedWrong.auraEmote).toBe('none');
      expect('characterForm' in sanitizedWrong).toBe(false);

      const sanitizedOwner = rm.sanitizeAppearance({
        characterSkin: ownerSkin,
        auraEmote: emoteId as AuraEmoteId,
      });
      expect(sanitizedOwner.auraEmote).toBe(emoteId);
    }

    // 2. Non-dual-form skins omit characterForm even if caller supplies characterForm: 1
    const singleSkinSanitized = rm.sanitizeAppearance({
      characterSkin: 'rem',
      characterForm: 1,
    });
    expect(singleSkinSanitized.characterForm).toBeUndefined();
    expect('characterForm' in singleSkinSanitized).toBe(false);

    // 3. updateAppearance & updateAuraState reject cross-skin emotes without corrupting characterForm
    const { room, player } = rm.createRoom({
      socketId: 'auth-host',
      playerName: 'KurumiPlayer',
      appearance: {
        characterSkin: 'kurumi_tokisaki',
        characterForm: 1,
        auraEmote: 'kurumi_zafkiel_time',
      },
    });
    expect(player.appearance.characterForm).toBe(1);
    expect(player.appearance.auraEmote).toBe('kurumi_zafkiel_time');

    // Sending rimuru's form-toggle or rem's exclusive emote in updateAuraState resets auraEmote to 'none' and preserves Kurumi's form 1
    rm.updateAuraState(room.roomCode, player.id, { auraEmote: 'rimuru_form_shift' });
    expect(player.appearance.auraEmote).toBe('none');
    expect(player.appearance.characterForm).toBe(1);

    rm.updateAuraState(room.roomCode, player.id, { auraEmote: 'rem_oni_flail' });
    expect(player.appearance.auraEmote).toBe('none');
    expect(player.appearance.characterForm).toBe(1);

    // Switching skin in updateAppearance to another dual-form skin resets form to 0 unless explicitly provided,
    // and strips old skin's bound emote
    rm.updateAppearance(room.roomCode, player.id, {
      characterSkin: 'kurumi_tokisaki',
      auraEmote: 'kurumi_zafkiel_time',
      characterForm: 1,
    });
    rm.updateAppearance(room.roomCode, player.id, {
      characterSkin: 'rimuru_tempest',
    });
    expect(player.appearance.characterSkin).toBe('rimuru_tempest');
    expect(player.appearance.characterForm).toBe(0);
    expect(player.appearance.auraEmote).toBe('none');

    // Switching to single-form skin removes characterForm completely
    rm.updateAppearance(room.roomCode, player.id, {
      characterSkin: 'zero_two',
      auraEmote: 'zero_two_darling_dance',
    });
    expect(player.appearance.characterSkin).toBe('zero_two');
    expect(player.appearance.auraEmote).toBe('zero_two_darling_dance');
    expect('characterForm' in player.appearance).toBe(false);

    // updateAuraState on single-form skin ignores characterForm and rejects foreign emotes
    rm.updateAuraState(room.roomCode, player.id, {
      auraEmote: 'nezuko_form_shift',
      characterForm: 1,
    });
    expect(player.appearance.auraEmote).toBe('none');
    expect('characterForm' in player.appearance).toBe(false);
  });

  it('toggles dual-form characters (0 -> 1 -> 0), persists form across pose/emote/phase transitions, and resets on playAgain', () => {
    vi.useFakeTimers();
    const rm = new RoomManager();
    const ge = new GameEngine({ roomManager: rm, fastTestMode: true });

    const { room, player: kurumiHost } = rm.createRoom({
      socketId: 'df-host',
      playerName: 'Kurumi',
      appearance: { characterSkin: 'kurumi_tokisaki' },
    });
    activeRooms.push({ engine: ge, roomCode: room.roomCode });

    const { player: rimuruGuest } = rm.joinRoom({
      roomCode: room.roomCode,
      socketId: 'df-rimuru',
      playerName: 'Rimuru',
      appearance: { characterSkin: 'rimuru_tempest' },
    });
    const { player: nezukoGuest } = rm.joinRoom({
      roomCode: room.roomCode,
      socketId: 'df-nezuko',
      playerName: 'Nezuko',
      appearance: { characterSkin: 'nezuko_kamado' },
    });
    rm.addBot(room.roomCode, kurumiHost.id);
    rm.addBot(room.roomCode, kurumiHost.id);

    // All dual-form skins start at form 0
    expect(kurumiHost.appearance.characterForm).toBe(0);
    expect(rimuruGuest.appearance.characterForm).toBe(0);
    expect(nezukoGuest.appearance.characterForm).toBe(0);

    // Verify bots that rolled dual-form skins start at form 0
    for (const bot of room.players.filter((p) => p.isBot)) {
      if (isDualFormSkin(bot.appearance.characterSkin)) {
        expect(bot.appearance.characterForm).toBe(0);
      } else {
        expect('characterForm' in bot.appearance).toBe(false);
      }
    }

    ge.startGame(room, kurumiHost.id);
    expect(room.phase).toBe('ROLE_REVEAL');

    // Toggle Kurumi 0 -> 1 in ROLE_REVEAL; auraEmote resets to 'none' (one-shot SFX)
    rm.updateAuraState(room.roomCode, kurumiHost.id, { auraEmote: 'kurumi_form_shift' });
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(kurumiHost.appearance.auraEmote).toBe('none');

    // Toggle Rimuru 0 -> 1 and Nezuko 0 -> 1
    rm.updateAuraState(room.roomCode, rimuruGuest.id, { auraEmote: 'rimuru_form_shift' });
    rm.updateAuraState(room.roomCode, nezukoGuest.id, { auraEmote: 'nezuko_form_shift' });
    expect(rimuruGuest.appearance.characterForm).toBe(1);
    expect(rimuruGuest.appearance.auraEmote).toBe('none');
    expect(nezukoGuest.appearance.characterForm).toBe(1);
    expect(nezukoGuest.appearance.auraEmote).toBe('none');

    // Changing auraPose preserves form 1
    rm.updateAuraState(room.roomCode, kurumiHost.id, { auraPose: 'infinity_hover' });
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(kurumiHost.appearance.auraPose).toBe('infinity_hover');

    // Switching to exclusive emote, universal emote, and back to 'none' preserves form 1
    rm.updateAuraState(room.roomCode, kurumiHost.id, { auraEmote: 'kurumi_zafkiel_time' });
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(kurumiHost.appearance.auraEmote).toBe('kurumi_zafkiel_time');

    rm.updateAuraState(room.roomCode, kurumiHost.id, { auraEmote: 'swag_walk' });
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(kurumiHost.appearance.auraEmote).toBe('swag_walk');

    rm.updateAuraState(room.roomCode, kurumiHost.id, { auraEmote: 'none' });
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(kurumiHost.appearance.auraEmote).toBe('none');

    // Advancing through ROLE_REVEAL -> NIGHT_* -> DAY_* preserves characterForm: 1
    let revealSteps = 0;
    while (room.phase === 'ROLE_REVEAL' && revealSteps < 30) {
      revealSteps += 1;
      vi.advanceTimersByTime(500);
    }
    expect(room.phase.startsWith('NIGHT_')).toBe(true);
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(rimuruGuest.appearance.characterForm).toBe(1);
    expect(nezukoGuest.appearance.characterForm).toBe(1);

    // Toggle Rimuru 1 -> 0 mid-night
    rm.updateAuraState(room.roomCode, rimuruGuest.id, { auraEmote: 'rimuru_form_shift' });
    expect(rimuruGuest.appearance.characterForm).toBe(0);
    expect(rimuruGuest.appearance.auraEmote).toBe('none');

    // Advance into DAY_DISCUSSION / DAY_VOTING / GAME_OVER
    let safety = 0;
    while (room.phase !== 'DAY_DISCUSSION' && room.phase !== 'GAME_OVER' && safety < 400) {
      safety += 1;
      vi.advanceTimersByTime(500);
    }
    expect(kurumiHost.appearance.characterForm).toBe(1);
    expect(nezukoGuest.appearance.characterForm).toBe(1);
    expect(rimuruGuest.appearance.characterForm).toBe(0);

    // Drive match to GAME_OVER and test playAgain() reset
    driveHumanHostAndBotsToGameOver(ge, room, kurumiHost.id);
    expect(room.phase).toBe('GAME_OVER');

    // Give Kurumi an active emote before playAgain
    rm.updateAuraState(room.roomCode, kurumiHost.id, { auraEmote: 'kurumi_zafkiel_time' });
    expect(kurumiHost.appearance.characterForm).toBe(1);

    ge.playAgain(room, kurumiHost.id);
    expect(room.phase).toBe('LOBBY');
    expect(kurumiHost.appearance.characterForm).toBe(0);
    expect(kurumiHost.appearance.auraEmote).toBe('none');
    expect(rimuruGuest.appearance.characterForm).toBe(0);
    expect(rimuruGuest.appearance.auraEmote).toBe('none');
    expect(nezukoGuest.appearance.characterForm).toBe(0);
    expect(nezukoGuest.appearance.auraEmote).toBe('none');
  });

  it('broadcasts characterForm and exclusive emotes in real time via Socket.IO and recovers state on room:rejoin mid-match', () => {
    vi.useFakeTimers();
    const { io, connectSocket } = createMockIo();
    const rm = new RoomManager();
    const ge = new GameEngine({
      roomManager: rm,
      fastTestMode: true,
      onRoomState: (room, publicState) => {
        io.to(room.roomCode).emit('room:state', publicState);
      },
    });
    registerSocketHandlers(io as never, rm, ge);

    const hostSocket = connectSocket('sock-host');
    const guestSocket = connectSocket('sock-guest');

    let roomCode = '';
    let hostId = '';
    hostSocket.trigger(
      'room:create',
      {
        playerName: 'KurumiHost',
        appearance: { characterSkin: 'kurumi_tokisaki' },
      },
      (res: { ok: boolean; roomCode: string; playerId: string }) => {
        expect(res.ok).toBe(true);
        roomCode = res.roomCode;
        hostId = res.playerId;
      },
    );
    activeRooms.push({ engine: ge, roomCode });

    let guestId = '';
    let guestToken = '';
    guestSocket.trigger(
      'room:join',
      {
        roomCode,
        playerName: 'RimuruGuest',
        appearance: { characterSkin: 'rimuru_tempest' },
      },
      (res: { ok: boolean; playerId: string; sessionToken: string }) => {
        expect(res.ok).toBe(true);
        guestId = res.playerId;
        guestToken = res.sessionToken;
      },
    );

    for (let i = 0; i < 3; i += 1) {
      hostSocket.trigger('room:add_bot');
    }

    hostSocket.trigger('game:start', {}, (res: { ok: boolean }) => {
      expect(res.ok).toBe(true);
    });

    // Clear prior messages and trigger form-shift + exclusive emote mid-match
    hostSocket.received.length = 0;
    guestSocket.received.length = 0;

    let toggleAckOk = false;
    hostSocket.trigger(
      'room:set_aura_state',
      { auraEmote: 'kurumi_form_shift' },
      (res: { ok: boolean }) => {
        toggleAckOk = res.ok;
      },
    );
    expect(toggleAckOk).toBe(true);

    // Both host and guest receive room:state with Kurumi at characterForm: 1 and auraEmote: 'none'
    const guestViewAfterShift = getLatestRoomState(guestSocket);
    const hostFromGuestView = guestViewAfterShift?.players.find((p) => p.id === hostId);
    expect(hostFromGuestView?.appearance.characterSkin).toBe('kurumi_tokisaki');
    expect(hostFromGuestView?.appearance.characterForm).toBe(1);
    expect(hostFromGuestView?.appearance.auraEmote).toBe('none');

    // Guest activates exclusive emote and shifts to Human form (0 -> 1)
    guestSocket.trigger('room:set_aura_state', { auraEmote: 'rimuru_form_shift' });
    guestSocket.trigger('room:set_aura_state', { auraEmote: 'rimuru_predator_bounce' });

    const hostViewAfterGuestEmote = getLatestRoomState(hostSocket);
    const guestFromHostView = hostViewAfterGuestEmote?.players.find((p) => p.id === guestId);
    expect(guestFromHostView?.appearance.characterSkin).toBe('rimuru_tempest');
    expect(guestFromHostView?.appearance.characterForm).toBe(1);
    expect(guestFromHostView?.appearance.auraEmote).toBe('rimuru_predator_bounce');

    // Unauthorized cross-skin emote over socket does NOT flip characterForm and resets auraEmote to 'none'
    guestSocket.trigger('room:set_aura_state', { auraEmote: 'kurumi_form_shift' });
    const hostViewAfterUnauthorized = getLatestRoomState(hostSocket);
    const guestAfterUnauthorized = hostViewAfterUnauthorized?.players.find((p) => p.id === guestId);
    expect(guestAfterUnauthorized?.appearance.characterForm).toBe(1);
    expect(guestAfterUnauthorized?.appearance.auraEmote).toBe('none');

    // Re-equip rimuru_predator_bounce before disconnect + mid-match room:rejoin
    guestSocket.trigger('room:set_aura_state', { auraEmote: 'rimuru_predator_bounce' });
    guestSocket.trigger('disconnect');

    const guestReconnectSocket = connectSocket('sock-guest-reconnected');
    let rejoinOk = false;
    guestReconnectSocket.trigger(
      'room:rejoin',
      { roomCode, playerId: guestId, sessionToken: guestToken },
      (res: { ok: boolean }) => {
        rejoinOk = res.ok;
      },
    );
    expect(rejoinOk).toBe(true);

    const rejoinedState = getLatestRoomState(guestReconnectSocket);
    expect(rejoinedState).toBeDefined();
    const recoveredGuest = rejoinedState?.players.find((p) => p.id === guestId);
    const recoveredHost = rejoinedState?.players.find((p) => p.id === hostId);
    expect(recoveredGuest?.appearance.characterForm).toBe(1);
    expect(recoveredGuest?.appearance.auraEmote).toBe('rimuru_predator_bounce');
    expect(recoveredHost?.appearance.characterForm).toBe(1);

    // Advance to GAME_OVER and verify game:play_again broadcasts characterForm: 0 reset
    const room = rm.getRoom(roomCode)!;
    driveHumanHostAndBotsToGameOver(ge, room, hostId);
    expect(room.phase).toBe('GAME_OVER');

    guestReconnectSocket.received.length = 0;
    hostSocket.trigger('game:play_again', {}, (res: { ok: boolean }) => {
      expect(res.ok).toBe(true);
    });

    const lobbyResetState = getLatestRoomState(guestReconnectSocket);
    expect(lobbyResetState?.phase).toBe('LOBBY');
    expect(lobbyResetState?.players.find((p) => p.id === hostId)?.appearance.characterForm).toBe(0);
    expect(lobbyResetState?.players.find((p) => p.id === hostId)?.appearance.auraEmote).toBe('none');
    expect(lobbyResetState?.players.find((p) => p.id === guestId)?.appearance.characterForm).toBe(0);
    expect(lobbyResetState?.players.find((p) => p.id === guestId)?.appearance.auraEmote).toBe('none');
  });
});
