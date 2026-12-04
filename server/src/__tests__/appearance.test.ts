import { describe, it, expect } from 'vitest';
import { RoomManager } from '../roomManager.js';
import {
  ACCESSORY_STYLES,
  AURA_EMOTES,
  AURA_POSES,
  CHARACTER_MODELS,
  CHARACTER_SKINS,
  EMOTE_CHARACTER_BINDINGS,
  HAT_COLORS,
  HAT_STYLES,
  SHIRT_COLORS,
  SKIN_COLORS,
  WOLF_STYLES,
} from '../constants.js';
import type { PlayerAppearance } from '../types.js';

function expectValidAppearance(appearance: PlayerAppearance): void {
  expect(SHIRT_COLORS).toContain(appearance.shirtColor);
  expect(HAT_STYLES).toContain(appearance.hatStyle);
  expect(HAT_COLORS).toContain(appearance.hatColor);
  expect(appearance.characterModel).toBeDefined();
  expect(CHARACTER_MODELS).toContain(appearance.characterModel);
  expect(appearance.wolfStyle).toBeDefined();
  expect(WOLF_STYLES).toContain(appearance.wolfStyle);
  expect(appearance.skinColor).toBeDefined();
  expect(SKIN_COLORS).toContain(appearance.skinColor);
  expect(appearance.accessory).toBeDefined();
  expect(ACCESSORY_STYLES).toContain(appearance.accessory);
  expect(appearance.characterSkin).toBeDefined();
  expect(CHARACTER_SKINS).toContain(appearance.characterSkin);
  expect(appearance.auraPose).toBeDefined();
  expect(AURA_POSES).toContain(appearance.auraPose);
  expect(appearance.auraEmote).toBeDefined();
  expect(AURA_EMOTES).toContain(appearance.auraEmote);
}

describe('PlayerAppearance schema & RoomManager sanitization', () => {
  it('sanitizes a legacy 3-field payload and fills valid defaults for new fields', () => {
    const roomManager = new RoomManager();
    const legacyPayload: PlayerAppearance = {
      shirtColor: '#2563eb',
      hatStyle: 'beanie',
      hatColor: '#1e293b',
    };

    const sanitized = roomManager.sanitizeAppearance(legacyPayload);

    expect(sanitized.shirtColor).toBe('#2563eb');
    expect(sanitized.hatStyle).toBe('beanie');
    expect(sanitized.hatColor).toBe('#1e293b');
    expect(sanitized.characterSkin).toBe('none');
    expect(sanitized.auraPose).toBe('none');
    expect(sanitized.auraEmote).toBe('none');
    expectValidAppearance(sanitized);

    const { room, player } = roomManager.createRoom({
      socketId: 'legacy-host',
      playerName: 'LegacyHost',
      appearance: legacyPayload,
    });

    expect(player.appearance.shirtColor).toBe('#2563eb');
    expect(player.appearance.hatStyle).toBe('beanie');
    expect(player.appearance.hatColor).toBe('#1e293b');
    expect(player.appearance.characterSkin).toBe('none');
    expect(player.appearance.auraPose).toBe('none');
    expect(player.appearance.auraEmote).toBe('none');
    expectValidAppearance(player.appearance);

    const publicState = roomManager.getPublicRoomState(room);
    expect(publicState.players[0].appearance).toEqual(player.appearance);
  });

  it('round-trips all valid new appearance fields through createRoom, joinRoom, updateAppearance, and getPublicRoomState', () => {
    const roomManager = new RoomManager();

    const hostAppearance: PlayerAppearance = {
      shirtColor: '#e11d48',
      hatStyle: 'wolf_hood',
      hatColor: '#b91c1c',
      characterModel: 'knight',
      wolfStyle: 'crimson',
      skinColor: '#e0ac69',
      accessory: 'cape',
    };

    const { room, player: host } = roomManager.createRoom({
      socketId: 'host-1',
      playerName: 'Host',
      appearance: hostAppearance,
    });

    expect(host.appearance).toMatchObject(hostAppearance);
    expect(host.appearance.characterSkin).toBe('none');
    expect(host.appearance.auraPose).toBe('none');
    expect(host.appearance.auraEmote).toBe('none');

    const guestAppearance: PlayerAppearance = {
      shirtColor: '#4f46e5',
      hatStyle: 'horns',
      hatColor: '#7e22ce',
      characterModel: 'mage',
      wolfStyle: 'frost',
      skinColor: '#fde2c4',
      accessory: 'aura_moon',
    };

    const { player: guest } = roomManager.joinRoom({
      roomCode: room.roomCode,
      socketId: 'guest-1',
      playerName: 'Guest',
      appearance: guestAppearance,
    });

    expect(guest.appearance).toMatchObject(guestAppearance);
    expect(guest.appearance.characterSkin).toBe('none');
    expect(guest.appearance.auraPose).toBe('none');
    expect(guest.appearance.auraEmote).toBe('none');

    const updatedGuestFields: Partial<PlayerAppearance> = {
      hatStyle: 'wolf_hood',
      characterModel: 'barbarian',
      wolfStyle: 'fox',
      skinColor: '#5c3824',
      accessory: 'aura_ember',
    };

    roomManager.updateAppearance(room.roomCode, guest.id, updatedGuestFields);

    const expectedUpdatedGuest: PlayerAppearance = {
      ...guestAppearance,
      ...updatedGuestFields,
    };
    expect(guest.appearance).toMatchObject(expectedUpdatedGuest);
    expect(guest.appearance.characterSkin).toBe('none');
    expect(guest.appearance.auraPose).toBe('none');
    expect(guest.appearance.auraEmote).toBe('none');

    const publicState = roomManager.getPublicRoomState(room);
    const publicHost = publicState.players.find((p) => p.id === host.id);
    const publicGuest = publicState.players.find((p) => p.id === guest.id);

    expect(publicHost?.appearance).toMatchObject(hostAppearance);
    expect(publicHost?.appearance.characterSkin).toBe('none');
    expect(publicHost?.appearance.auraPose).toBe('none');
    expect(publicHost?.appearance.auraEmote).toBe('none');
    expect(publicGuest?.appearance).toMatchObject(expectedUpdatedGuest);
    expect(publicGuest?.appearance.characterSkin).toBe('none');
    expect(publicGuest?.appearance.auraPose).toBe('none');
    expect(publicGuest?.appearance.auraEmote).toBe('none');

    // Ensure every single allowlisted option in all new enums is accepted verbatim
    for (const model of CHARACTER_MODELS) {
      expect(roomManager.sanitizeAppearance({ characterModel: model }).characterModel).toBe(model);
    }
    for (const wolfStyle of WOLF_STYLES) {
      expect(roomManager.sanitizeAppearance({ wolfStyle }).wolfStyle).toBe(wolfStyle);
    }
    for (const skinColor of SKIN_COLORS) {
      expect(roomManager.sanitizeAppearance({ skinColor }).skinColor).toBe(skinColor);
    }
    for (const accessory of ACCESSORY_STYLES) {
      expect(roomManager.sanitizeAppearance({ accessory }).accessory).toBe(accessory);
    }
    for (const hatStyle of HAT_STYLES) {
      expect(roomManager.sanitizeAppearance({ hatStyle }).hatStyle).toBe(hatStyle);
    }
  });

  it('sanitizes invalid or malformed values for every field safely', () => {
    const roomManager = new RoomManager();

    const invalidPayload = {
      shirtColor: '#000000',
      hatStyle: 'spaceship_helmet',
      hatColor: 'not-a-color',
      characterModel: 'dragon_lord',
      wolfStyle: 'cyber_wolf',
      skinColor: '#123456',
      accessory: 'jetpack',
    } as unknown as Partial<PlayerAppearance>;

    const sanitized = roomManager.sanitizeAppearance(invalidPayload);

    expectValidAppearance(sanitized);
    expect(sanitized.shirtColor).not.toBe('#000000');
    expect(sanitized.hatStyle).not.toBe('spaceship_helmet');
    expect(sanitized.hatColor).not.toBe('not-a-color');
    expect(sanitized.characterModel).not.toBe('dragon_lord');
    expect(sanitized.wolfStyle).not.toBe('cyber_wolf');
    expect(sanitized.skinColor).not.toBe('#123456');
    expect(sanitized.accessory).not.toBe('jetpack');

    const nonStringPayload = {
      shirtColor: 12345,
      hatStyle: null,
      hatColor: {},
      characterModel: ['knight'],
      wolfStyle: true,
      skinColor: 0,
      accessory: { bad: true },
    } as unknown as Partial<PlayerAppearance>;

    expectValidAppearance(roomManager.sanitizeAppearance(nonStringPayload));

    // Updating a player with invalid values replaces them with valid entries without throwing
    const { room, player } = roomManager.createRoom({
      socketId: 'host-invalid',
      playerName: 'Tester',
      appearance: {
        shirtColor: '#16a34a',
        hatStyle: 'crown',
        hatColor: '#f59e0b',
        characterModel: 'rogue',
        wolfStyle: 'husky',
        skinColor: '#c68642',
        accessory: 'lantern',
      },
    });

    roomManager.updateAppearance(room.roomCode, player.id, {
      characterModel: 'invalid_model' as unknown as PlayerAppearance['characterModel'],
      wolfStyle: 'invalid_wolf' as unknown as PlayerAppearance['wolfStyle'],
      skinColor: '#abcdef',
      accessory: 'invalid_acc' as unknown as PlayerAppearance['accessory'],
    });

    expectValidAppearance(player.appearance);
    expect(player.appearance.shirtColor).toBe('#16a34a');
    expect(player.appearance.hatStyle).toBe('crown');
    expect(player.appearance.hatColor).toBe('#f59e0b');
  });

  it('gives added bots valid randomized appearance fields', () => {
    const roomManager = new RoomManager();
    const { room, player: host } = roomManager.createRoom({
      socketId: 'bot-host',
      playerName: 'Host',
    });

    const botCount = 15;
    for (let i = 0; i < botCount; i += 1) {
      roomManager.addBot(room.roomCode, host.id);
    }

    const bots = room.players.filter((p) => p.isBot);
    expect(bots).toHaveLength(botCount);

    const models = new Set<string>();
    const wolfStyles = new Set<string>();
    const skinColors = new Set<string>();
    const accessories = new Set<string>();
    const characterSkins = new Set<string>();
    const auraPoses = new Set<string>();

    for (const bot of bots) {
      expectValidAppearance(bot.appearance);
      expect(bot.appearance.auraEmote).toBe('none');
      models.add(bot.appearance.characterModel!);
      wolfStyles.add(bot.appearance.wolfStyle!);
      skinColors.add(bot.appearance.skinColor!);
      accessories.add(bot.appearance.accessory!);
      characterSkins.add(bot.appearance.characterSkin!);
      auraPoses.add(bot.appearance.auraPose!);
    }

    // With 15 bots, randomized selections should exhibit variety across appearance properties
    expect(models.size).toBeGreaterThan(1);
    expect(wolfStyles.size).toBeGreaterThan(1);
    expect(skinColors.size).toBeGreaterThan(1);
    expect(accessories.size).toBeGreaterThan(1);
    expect(characterSkins.size).toBeGreaterThan(1);
    expect(auraPoses.size).toBeGreaterThan(1);

    const publicState = roomManager.getPublicRoomState(room);
    for (const pubPlayer of publicState.players) {
      expectValidAppearance(pubPlayer.appearance);
    }
  });

  it('round-trips all CHARACTER_SKINS, AURA_POSES, and AURA_EMOTES and defaults invalid values to none', () => {
    const roomManager = new RoomManager();

    for (const characterSkin of CHARACTER_SKINS) {
      expect(roomManager.sanitizeAppearance({ characterSkin }).characterSkin).toBe(characterSkin);
    }
    for (const auraPose of AURA_POSES) {
      expect(roomManager.sanitizeAppearance({ auraPose }).auraPose).toBe(auraPose);
    }
    for (const auraEmote of AURA_EMOTES) {
      const boundSkin = EMOTE_CHARACTER_BINDINGS[auraEmote];
      if (boundSkin) {
        expect(
          roomManager.sanitizeAppearance({ characterSkin: boundSkin, auraEmote }).auraEmote,
        ).toBe(auraEmote);
        expect(roomManager.sanitizeAppearance({ auraEmote }).auraEmote).toBe('none');
        const mismatchedSkin = boundSkin === 'piccolo' ? 'gojo' : 'piccolo';
        expect(
          roomManager.sanitizeAppearance({ characterSkin: mismatchedSkin, auraEmote }).auraEmote,
        ).toBe('none');
      } else {
        expect(roomManager.sanitizeAppearance({ auraEmote }).auraEmote).toBe(auraEmote);
      }
    }

    const invalidAura = roomManager.sanitizeAppearance({
      characterSkin: 'goku_ultra' as unknown as PlayerAppearance['characterSkin'],
      auraPose: 't_pose' as unknown as PlayerAppearance['auraPose'],
      auraEmote: 'macarena' as unknown as PlayerAppearance['auraEmote'],
    });
    expect(invalidAura.characterSkin).toBe('none');
    expect(invalidAura.auraPose).toBe('none');
    expect(invalidAura.auraEmote).toBe('none');

    const nonStringAura = roomManager.sanitizeAppearance({
      characterSkin: 42 as unknown as PlayerAppearance['characterSkin'],
      auraPose: null as unknown as PlayerAppearance['auraPose'],
      auraEmote: { id: 'swag_walk' } as unknown as PlayerAppearance['auraEmote'],
    });
    expect(nonStringAura.characterSkin).toBe('none');
    expect(nonStringAura.auraPose).toBe('none');
    expect(nonStringAura.auraEmote).toBe('none');

    const hostAppearance: PlayerAppearance = {
      shirtColor: '#9333ea',
      hatStyle: 'none',
      hatColor: '#1e293b',
      characterModel: 'classic',
      wolfStyle: 'timber',
      skinColor: '#c68642',
      accessory: 'none',
      characterSkin: 'piccolo',
      auraPose: 'piccolo_aura',
      auraEmote: 'piccolo_flex',
    };

    const { room, player: host } = roomManager.createRoom({
      socketId: 'aura-host',
      playerName: 'PiccoloHost',
      appearance: hostAppearance,
    });
    expect(host.appearance).toEqual(hostAppearance);

    const guestAppearance: PlayerAppearance = {
      shirtColor: '#475569',
      hatStyle: 'none',
      hatColor: '#1e293b',
      characterModel: 'classic',
      wolfStyle: 'crimson',
      skinColor: '#fde2c4',
      accessory: 'none',
      characterSkin: 'sung_jin_woo',
      auraPose: 'monarch_arise',
      auraEmote: 'monarch_domain',
    };

    const { player: guest } = roomManager.joinRoom({
      roomCode: room.roomCode,
      socketId: 'aura-guest',
      playerName: 'JinWooGuest',
      appearance: guestAppearance,
    });
    expect(guest.appearance).toEqual(guestAppearance);

    roomManager.updateAppearance(room.roomCode, guest.id, {
      characterSkin: 'batman',
      auraPose: 'gargoyle_brood',
      auraEmote: 'heartburn_float',
    });

    const pub = roomManager.getPublicRoomState(room);
    expect(pub.players.find((p) => p.id === host.id)?.appearance).toEqual(hostAppearance);
    expect(pub.players.find((p) => p.id === guest.id)?.appearance).toEqual({
      ...guestAppearance,
      characterSkin: 'batman',
      auraPose: 'gargoyle_brood',
      auraEmote: 'heartburn_float',
    });
  });

  it('updates auraPose and auraEmote mid-game via updateAuraState with exact preservation and reset semantics', () => {
    const roomManager = new RoomManager();
    const initialAppearance: PlayerAppearance = {
      shirtColor: '#4f46e5',
      hatStyle: 'none',
      hatColor: '#7e22ce',
      characterModel: 'classic',
      wolfStyle: 'frost',
      skinColor: '#fde2c4',
      accessory: 'cape',
      characterSkin: 'gojo',
      auraPose: 'infinity_hover',
      auraEmote: 'swag_walk',
    };

    const { room, player } = roomManager.createRoom({
      socketId: 'midgame-host',
      playerName: 'Gojo',
      appearance: initialAppearance,
    });

    // Simulate active in-game phase where room:update_appearance is blocked
    room.phase = 'DAY_DISCUSSION';

    // Update only auraPose -> auraEmote must be preserved, skin/outfit untouched
    roomManager.updateAuraState(room.roomCode, player.id, {
      auraPose: 'piccolo_aura',
    });
    expect(player.appearance).toEqual({
      ...initialAppearance,
      auraPose: 'piccolo_aura',
      auraEmote: 'swag_walk',
    });

    // Update only auraEmote -> auraPose must be preserved, skin/outfit untouched
    roomManager.updateAuraState(room.roomCode, player.id, {
      auraEmote: 'heartburn_float',
    });
    expect(player.appearance).toEqual({
      ...initialAppearance,
      auraPose: 'piccolo_aura',
      auraEmote: 'heartburn_float',
    });

    // Night phase: invalid auraPose resets to 'none' while undefined auraEmote is preserved
    room.phase = 'NIGHT_WEREWOLF';
    roomManager.updateAuraState(room.roomCode, player.id, {
      auraPose: 'invalid_pose',
      auraEmote: undefined,
    });
    expect(player.appearance).toEqual({
      ...initialAppearance,
      auraPose: 'none',
      auraEmote: 'heartburn_float',
    });

    // Invalid auraEmote resets to 'none' while undefined auraPose is preserved
    roomManager.updateAuraState(room.roomCode, player.id, {
      auraEmote: 999,
    });
    expect(player.appearance).toEqual({
      ...initialAppearance,
      auraPose: 'none',
      auraEmote: 'none',
    });

    const pub = roomManager.getPublicRoomState(room);
    expect(pub.players[0].appearance).toEqual({
      ...initialAppearance,
      auraPose: 'none',
      auraEmote: 'none',
    });

    // Verify tsundere_stomp emote round-trips mid-game
    roomManager.updateAuraState(room.roomCode, player.id, {
      auraEmote: 'tsundere_stomp',
    });
    expect(player.appearance.auraEmote).toBe('tsundere_stomp');
    expect(roomManager.getPublicRoomState(room).players[0].appearance.auraEmote).toBe(
      'tsundere_stomp',
    );
  });
});
