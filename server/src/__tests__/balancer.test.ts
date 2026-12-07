import { describe, it, expect } from 'vitest';
import {
  balanceRoles,
  evaluateSetup,
  exportSetupConfig,
  getPresetConfig,
  importSetupConfig,
} from '../balancer.js';
import { ALL_ROLE_IDS, DEFAULT_SETTINGS, createEmptyRoleCounts } from '../constants.js';
import type { AutoStyle } from '../types.js';

describe('Auto-Balancer (balancer.ts)', () => {
  it('Chạy qua toàn bộ dải sĩ số từ 5 đến 20 người (cả 3 phong cách) hợp lệ, đúng slot, dưới 10ms', () => {
    const styles: AutoStyle[] = ['BASIC', 'TACTICAL', 'CHAOS'];

    for (let n = 5; n <= 20; n += 1) {
      const minWolves = Math.max(1, Math.floor(n / 4));
      const maxWolves = Math.floor(n / 3);
      const maxNeutrals = n < 10 ? 1 : 2;

      for (const style of styles) {
        const result = balanceRoles({
          playerCount: n,
          mode: 'AUTO',
          style,
        });

        expect(result.evaluation.totalSlots).toBe(n);
        expect(result.evaluation.factionCounts.WEREWOLF).toBeGreaterThanOrEqual(minWolves);
        expect(result.evaluation.factionCounts.WEREWOLF).toBeLessThanOrEqual(maxWolves);
        expect(result.evaluation.factionCounts.NEUTRAL).toBeLessThanOrEqual(maxNeutrals);
        expect(result.evaluation.isValidToStart).toBe(true);
        expect(result.elapsedMs).toBeLessThan(10);
      }
    }
  });

  it('Ca biên: Host ghim sẵn 2 Sói mạnh (ALPHA_WOLF + WOLF_SEER) từ 5 đến 20 người luôn hợp lệ, không treo và đủ slot', () => {
    for (let n = 5; n <= 20; n += 1) {
      const result = balanceRoles({
        playerCount: n,
        mode: 'HYBRID',
        style: 'CHAOS',
        pinnedRoles: ['ALPHA_WOLF', 'WOLF_SEER'],
      });

      expect(result.evaluation.totalSlots).toBe(n);
      expect(result.roleCounts.ALPHA_WOLF).toBe(1);
      expect(result.roleCounts.WOLF_SEER).toBe(1);
      expect(result.evaluation.factionCounts.WEREWOLF).toBeGreaterThanOrEqual(2);
      expect(result.evaluation.isValidToStart).toBe(true);
      expect(result.elapsedMs).toBeLessThan(10);
    }
  });

  it('Reroll sinh tổ hợp hợp lệ mới và tránh trùng bộ bài cũ khi có nhiều lựa chọn', () => {
    const first = balanceRoles({
      playerCount: 10,
      mode: 'AUTO',
      style: 'TACTICAL',
    });
    const second = balanceRoles({
      playerCount: 10,
      mode: 'AUTO',
      style: 'TACTICAL',
      previousSignature: first.signature,
    });

    expect(second.evaluation.totalSlots).toBe(10);
    expect(second.signature).not.toBe(first.signature);
  });

  it('3 Preset nhanh & Export/Import JSON + mã chuỗi ngắn MS3D hoạt động chính xác', () => {
    const p6 = getPresetConfig('BASIC_6', 6);
    const p9 = getPresetConfig('ADVANCED_9', 9);
    const p12 = getPresetConfig('CHAOS_12', 12);

    expect(Object.values(p6.roleCounts).reduce((a, b) => a + b, 0)).toBe(6);
    expect(Object.values(p9.roleCounts).reduce((a, b) => a + b, 0)).toBe(9);
    expect(Object.values(p12.roleCounts).reduce((a, b) => a + b, 0)).toBe(12);

    const exported = exportSetupConfig(DEFAULT_SETTINGS);
    expect(exported.code.startsWith('MS3D-')).toBe(true);

    const fromCode = importSetupConfig(exported.code);
    const fromJson = importSetupConfig(exported.json);
    expect(fromCode.setupMode).toBe(DEFAULT_SETTINGS.setupMode);
    expect(fromJson.rules?.serialKillerImmuneToWolf).toBe(true);
  });

  it('Hỗ trợ đủ 26 vai trò & Sói Trắng (WHITE_WOLF) thuộc phe NEUTRAL nên không bao giờ là Sói duy nhất', () => {
    expect(ALL_ROLE_IDS).toHaveLength(26);
    expect(ALL_ROLE_IDS).toContain('APPRENTICE_SEER');
    expect(ALL_ROLE_IDS).toContain('EXECUTIONER');
    expect(ALL_ROLE_IDS).toContain('NECROMANCER');

    const whiteWolfOnly = createEmptyRoleCounts();
    whiteWolfOnly.WHITE_WOLF = 1;
    whiteWolfOnly.VILLAGER = 4;
    const evalOnly = evaluateSetup(whiteWolfOnly, 5);
    expect(evalOnly.factionCounts.WEREWOLF).toBe(0);
    expect(evalOnly.factionCounts.NEUTRAL).toBe(1);
    expect(evalOnly.isValidToStart).toBe(false);

    for (let n = 5; n <= 12; n += 1) {
      const result = balanceRoles({
        playerCount: n,
        mode: 'HYBRID',
        style: 'CHAOS',
        pinnedRoles: ['WHITE_WOLF'],
      });
      expect(result.roleCounts.WHITE_WOLF).toBe(1);
      expect(result.evaluation.factionCounts.WEREWOLF).toBeGreaterThanOrEqual(1);
      expect(result.evaluation.isValidToStart).toBe(true);
    }

    // Dependency checks for newly added roles
    for (let n = 8; n <= 14; n += 1) {
      const appRes = balanceRoles({
        playerCount: n,
        mode: 'HYBRID',
        style: 'TACTICAL',
        pinnedRoles: ['APPRENTICE_SEER'],
      });
      expect(appRes.roleCounts.APPRENTICE_SEER).toBe(1);
      expect(appRes.roleCounts.SEER).toBeGreaterThanOrEqual(1);
      expect(appRes.evaluation.isValidToStart).toBe(true);

      const execRes = balanceRoles({
        playerCount: n,
        mode: 'HYBRID',
        style: 'CHAOS',
        pinnedRoles: ['EXECUTIONER'],
      });
      expect(execRes.roleCounts.EXECUTIONER).toBe(1);
      expect(execRes.roleCounts.VILLAGER).toBeGreaterThanOrEqual(1);
      expect(execRes.evaluation.isValidToStart).toBe(true);
    }
  });

  it('Export/Import đồng bộ đầy đủ 9 rule modifiers, tieVoteBehavior, eventFrequency, giới hạn timer & tương thích mã MS3D cũ', () => {
    const customSettings = {
      ...DEFAULT_SETTINGS,
      setupMode: 'MANUAL' as const,
      autoStyle: 'CHAOS' as const,
      discussionTimeSec: 999,
      nightActionTimeSec: 2,
      votingTimeSec: 500,
      tieVoteBehavior: 'RANDOM_TIE' as const,
      eventFrequency: 'HIGH' as const,
      rules: {
        ...DEFAULT_SETTINGS.rules,
        noFirstNightKill: true,
        anonymousVoting: true,
        eventsEnabled: false,
        allowGhostChat: false,
      },
    };

    const exported = exportSetupConfig(customSettings);
    const parsed = importSetupConfig(exported.code);

    expect(parsed.discussionTimeSec).toBe(300);
    expect(parsed.nightActionTimeSec).toBe(10);
    expect(parsed.votingTimeSec).toBe(120);
    expect(parsed.tieVoteBehavior).toBe('RANDOM_TIE');
    expect(parsed.eventFrequency).toBe('HIGH');
    expect(parsed.rules?.noFirstNightKill).toBe(true);
    expect(parsed.rules?.anonymousVoting).toBe(true);
    expect(parsed.rules?.eventsEnabled).toBe(false);
    expect(parsed.rules?.allowGhostChat).toBe(false);

    // Legacy MS3D code without tieVoteBehavior / eventFrequency / v3 rules
    const legacyPayload = {
      setupMode: 'AUTO',
      autoStyle: 'BASIC',
      discussionTimeSec: 60,
      nightActionTimeSec: 25,
      votingTimeSec: 30,
      revealRoleOnDeath: true,
      rules: {
        bodyguardCanSelfProtect: false,
        serialKillerImmuneToWolf: true,
      },
    };
    const legacyCode = `MS3D-${Buffer.from(JSON.stringify(legacyPayload), 'utf8').toString('base64url')}`;
    const legacyImported = importSetupConfig(legacyCode);
    expect(legacyImported.setupMode).toBe('AUTO');
    expect(legacyImported.tieVoteBehavior).toBe('NO_LYNCH');
    expect(legacyImported.eventFrequency).toBe('NORMAL');
    expect(legacyImported.rules?.bodyguardCanSelfProtect).toBe(false);
    expect(legacyImported.rules?.eventsEnabled).toBe(true);
    expect(legacyImported.rules?.allowGhostChat).toBe(true);
  });
});
