import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AutoStyle, RoleId } from '../src/types.js';
import { ALL_ROLE_IDS } from '../src/constants.js';
import { ROLE_REGISTRY } from '../src/roles.js';
import {
  aggregateSimulations,
  simulateMatch,
  type SimMatchResult,
} from '../src/simulator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.resolve(__dirname, '../sim-logs');
fs.mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
const tagIdx = args.indexOf('--tag');
const tag = tagIdx !== -1 && args[tagIdx + 1] ? args[tagIdx + 1] : 'baseline';
const perComboIdx = args.indexOf('--per-combo');
const perCombo = perComboIdx !== -1 ? Math.max(2, Number(args[perComboIdx + 1]) || 20) : 20;

const PLAYER_COUNTS = [5, 6, 7, 8, 9, 10, 12, 15, 18, 20];
const STYLES: AutoStyle[] = ['BASIC', 'TACTICAL', 'CHAOS'];

const startTs = performance.now();
console.log(`\n=== Running Werewolf Simulation [${tag}] (${perCombo} games/combo) ===`);

// 1. Main AUTO sweep across 5..20 players & all 3 styles
const mainMatches: SimMatchResult[] = [];
let idSeq = 1;
for (const n of PLAYER_COUNTS) {
  for (const style of STYLES) {
    for (let i = 0; i < perCombo; i += 1) {
      const m = simulateMatch({
        matchId: `${tag}_auto_${idSeq++}_${n}p_${style}`,
        playerCount: n,
        style,
        mode: 'AUTO',
        eventsEnabled: true,
        eventFrequency: 'NORMAL',
        revealRoleOnDeath: true,
        captureFullLogs: true,
      });
      mainMatches.push(m);
    }
  }
}

// 2. Targeted HYBRID per-role probe (30 matches per special role at suitable N)
const roleProbeMatches: SimMatchResult[] = [];
const probePerRole = Math.max(15, Math.round(perCombo * 1.5));
const probeRoles = ALL_ROLE_IDS.filter((r) => r !== 'VILLAGER' && r !== 'WEREWOLF');

for (const roleId of probeRoles) {
  const def = ROLE_REGISTRY[roleId];
  const n = Math.max(9, def.minRecommendedPlayers ?? 9);
  for (let i = 0; i < probePerRole; i += 1) {
    const m = simulateMatch({
      matchId: `${tag}_probe_${roleId}_${i + 1}`,
      playerCount: n,
      style: def.faction === 'NEUTRAL' ? 'CHAOS' : 'TACTICAL',
      mode: 'HYBRID',
      pinnedRoles: [roleId],
      eventsEnabled: true,
      eventFrequency: 'NORMAL',
      revealRoleOnDeath: true,
      captureFullLogs: i < 3, // Save full transcripts for first 3 per role, keep file size lean
    });
    roleProbeMatches.push(m);
  }
}

// 3. Dependency / Necessity Experiments (40 matches each in 9P TACTICAL)
const expMatches = (
  label: string,
  opts: {
    pinnedRoles?: RoleId[];
    bannedRoles?: RoleId[];
    style?: AutoStyle;
    playerCount?: number;
  },
  count = 40,
) => {
  const list: SimMatchResult[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push(
      simulateMatch({
        matchId: `${tag}_exp_${label}_${i + 1}`,
        playerCount: opts.playerCount ?? 9,
        style: opts.style ?? 'TACTICAL',
        mode: 'HYBRID',
        pinnedRoles: opts.pinnedRoles,
        bannedRoles: opts.bannedRoles,
        eventsEnabled: false,
        revealRoleOnDeath: true,
        captureFullLogs: false,
      }),
    );
  }
  return aggregateSimulations(list).overall;
};

const experiments = {
  noVanillaVillagers_9p: expMatches('no_villagers', { bannedRoles: ['VILLAGER'] }),
  withVanillaVillagers_9p: expMatches('with_villagers', { pinnedRoles: ['VILLAGER'] }),
  noInfoAnchor_9p: expMatches('no_info', { bannedRoles: ['SEER', 'DETECTIVE'] }),
  withSeerAnchor_9p: expMatches('with_seer', { pinnedRoles: ['SEER'] }),
  noDefenseAnchor_9p: expMatches('no_defense', {
    bannedRoles: ['BODYGUARD', 'WITCH', 'HUNTER', 'KNIGHT', 'ELDER'],
  }),
  withDefenseAnchor_9p: expMatches('with_defense', { pinnedRoles: ['BODYGUARD', 'WITCH'] }),
  piperIn8pChaos: expMatches('piper_8p', {
    playerCount: 8,
    style: 'CHAOS',
    pinnedRoles: ['PIPER'],
  }),
  piperIn12pChaos: expMatches('piper_12p', {
    playerCount: 12,
    style: 'CHAOS',
    pinnedRoles: ['PIPER'],
  }),
  alphaWolfIn9p: expMatches('alpha_9p', {
    playerCount: 9,
    style: 'TACTICAL',
    pinnedRoles: ['ALPHA_WOLF'],
  }),
  wolfSeerIn9p: expMatches('wolf_seer_9p', {
    playerCount: 9,
    style: 'TACTICAL',
    pinnedRoles: ['WOLF_SEER'],
  }),
  elderIn9p: expMatches('elder_9p', {
    playerCount: 9,
    style: 'TACTICAL',
    pinnedRoles: ['ELDER'],
  }),
};

const mainSummary = aggregateSimulations(mainMatches);
const combinedSummary = aggregateSimulations([...mainMatches, ...roleProbeMatches]);

const elapsedSec = Math.round(((performance.now() - startTs) / 1000) * 100) / 100;
console.log(
  `Completed ${mainMatches.length} AUTO + ${roleProbeMatches.length} Role-Probe + ${Object.keys(experiments).length * 40} Experiment matches in ${elapsedSec}s!`,
);

console.log('\n--- OVERALL AUTO SWEEP ---');
console.table([
  mainSummary.overall,
  ...Object.values(mainSummary.byStyle),
]);

console.log('\n--- BY PLAYER COUNT (AUTO SWEEP) ---');
console.table(Object.values(mainSummary.byPlayerCount));

console.log('\n--- AI BEHAVIOR METRICS (AUTO SWEEP) ---');
console.table([mainSummary.behaviorTotals]);

console.log('\n--- PER-ROLE PERFORMANCE (AUTO + PROBES) ---');
console.table(
  combinedSummary.roleStats.map((r) => ({
    roleId: r.roleId,
    faction: r.faction,
    wt: r.weight,
    minP: r.minRecommendedPlayers,
    games: r.gamesAppeared,
    persWinPct: r.personalWinRate,
    facWinWith: r.factionWinRateWithRole,
    facWinOut: r.factionWinRateWithoutRole,
    lift: r.marginalLift,
    survPct: r.survivalRate,
  })),
);

console.log('\n--- DEPENDENCY & BALANCE EXPERIMENTS ---');
console.table(
  Object.entries(experiments).map(([name, st]) => ({
    experiment: name,
    games: st.games,
    vilPct: st.villagerRate,
    wolfPct: st.werewolfRate,
    neutPct: st.neutralRate,
    drawPct: st.drawRate,
    rounds: st.avgRounds,
  })),
);

// Write summary JSON
fs.writeFileSync(
  path.join(outDir, `${tag}-summary.json`),
  JSON.stringify(
    {
      tag,
      generatedAt: new Date().toISOString(),
      elapsedSec,
      mainSummary,
      combinedRoleStats: combinedSummary.roleStats,
      experiments,
    },
    null,
    2,
  ),
  'utf8',
);

// Write full match logs JSON for AUTO sweep
fs.writeFileSync(
  path.join(outDir, `${tag}-matches.json`),
  JSON.stringify(mainMatches, null, 2),
  'utf8',
);

// Export 8 rich human-readable match transcripts (prioritizing seer clash + witch disclosure + diverse outcomes)
const pickTranscript = (pred: (m: SimMatchResult) => boolean, used: Set<string>) =>
  mainMatches.find((m) => !used.has(m.matchId) && pred(m));

const chosenTranscripts: SimMatchResult[] = [];
const usedIds = new Set<string>();
const selectors: Array<{ title: string; pred: (m: SimMatchResult) => boolean }> = [
  {
    title: 'Trận 1: Đấu trí Tiên Tri thật vs Sói giả Tiên Tri (TACTICAL 9-12P)',
    pred: (m) =>
      m.playerCount >= 8 &&
      m.playerCount <= 12 &&
      m.behavior.seerClashOccurred &&
      m.behavior.villagerDoubtStatements > 0,
  },
  {
    title: 'Trận 2: Phù Thủy cứu người và công khai giải oan (TACTICAL/BASIC)',
    pred: (m) =>
      m.behavior.witchDisclosedSave &&
      m.behavior.realSeerRevealed &&
      m.rounds >= 3,
  },
  {
    title: 'Trận 3: Phe Ma Sói thắng bằng chiến thuật giả vai (8-12P)',
    pred: (m) =>
      m.winnerFaction === 'WEREWOLF' &&
      m.behavior.wolfFakeSeerClaims > 0 &&
      m.playerCount >= 8,
  },
  {
    title: 'Trận 4: Phe Dân Làng phá án lật mặt Sói (8-12P)',
    pred: (m) =>
      m.winnerFaction === 'VILLAGER' &&
      m.behavior.seerClashOccurred &&
      m.playerCount >= 8,
  },
  {
    title: 'Trận 5: Ván Hỗn Loạn (CHAOS) — Phe Thứ 3 tạo đột biến',
    pred: (m) => m.style === 'CHAOS' && m.winnerFaction === 'NEUTRAL',
  },
  {
    title: 'Trận 6: Ván nhỏ 6 người (BASIC)',
    pred: (m) => m.playerCount === 6 && m.style === 'BASIC' && m.rounds >= 2,
  },
];

const mdLines: string[] = [
  `# Transcript Mô Phỏng Ma Sói 3D — [${tag.toUpperCase()}]`,
  '',
  `Tổng số trận AUTO sweep: **${mainMatches.length}** | Aborted: **${mainSummary.overall.aborted}**`,
  '',
];

for (const sel of selectors) {
  const m = pickTranscript(sel.pred, usedIds) ?? mainMatches.find((x) => !usedIds.has(x.matchId));
  if (!m) continue;
  usedIds.add(m.matchId);
  chosenTranscripts.push(m);

  const deckStr = Object.entries(m.roleCounts)
    .filter(([, c]) => c > 0)
    .map(([r, c]) => `${ROLE_REGISTRY[r as RoleId].name}×${c}`)
    .join(', ');

  mdLines.push(`## ${sel.title}`);
  mdLines.push(
    `- **Match ID**: \`${m.matchId}\` | **Sĩ số**: ${m.playerCount}P | **Style**: ${m.style} | **Trọng số**: ${m.initialWeight} (${m.balanceStatus})`,
  );
  mdLines.push(`- **Bộ bài**: ${deckStr}`);
  mdLines.push(
    `- **Kết quả**: **${m.winnerFaction}** sau **${m.rounds} vòng** — ${m.winnerReason}`,
  );
  mdLines.push(
    `- **Danh sách người chơi**: ${m.players.map((p) => `${p.name} (${ROLE_REGISTRY[p.initialRole].name}${p.turnedWerewolf ? '→Sói' : ''}, ${p.survived ? 'Sống' : 'Chết'})`).join(' | ')}`,
  );
  mdLines.push('');
  mdLines.push('```text');
  for (const l of m.logs) {
    if (l.type === 'PUBLIC_CHAT') {
      mdLines.push(`[N${l.day} CHAT] ${l.speakerName} (${l.speakerRole}): ${l.text}`);
    } else if (l.type === 'WOLF_CHAT') {
      mdLines.push(`[Đ${l.day} SÓI] ${l.speakerName} (${l.speakerRole}): ${l.text}`);
    } else if (l.type === 'NIGHT_ACTION') {
      mdLines.push(`[Đ${l.day} DIỄN BIẾN] ${l.text}`);
    } else if (l.type === 'VOTE_RESULT') {
      mdLines.push(`[N${l.day} VOTE] ${l.text}`);
    } else if (l.text.includes('Sự Kiện') || l.text.includes('tử nạn') || l.text.includes('bình yên') || l.text.includes('Trò chơi kết thúc') || l.text.includes('Thị Trưởng') || l.text.includes('Thợ Săn đã bắn') || l.text.includes('Thì Thầm')) {
      mdLines.push(`[N${l.day} HỆ THỐNG] ${l.text}`);
    }
  }
  mdLines.push('```');
  mdLines.push('');
}

fs.writeFileSync(
  path.join(outDir, `${tag}-transcripts.md`),
  mdLines.join('\n'),
  'utf8',
);

console.log(`\nSaved logs to:\n- ${path.join(outDir, `${tag}-summary.json`)}\n- ${path.join(outDir, `${tag}-matches.json`)}\n- ${path.join(outDir, `${tag}-transcripts.md`)}`);
