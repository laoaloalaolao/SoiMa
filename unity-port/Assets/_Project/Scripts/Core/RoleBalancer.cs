#nullable enable

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Reflection;
using System.Text;
using System.Threading;

namespace MaSoi3D.Core
{
    public class BalanceOptions
    {
        public int PlayerCount { get; set; }
        public SetupMode Mode { get; set; } = SetupMode.Auto;
        public AutoStyle Style { get; set; } = AutoStyle.Basic;
        public Dictionary<RoleId, RolePinState>? RolePins { get; set; }
        public List<RoleId>? PinnedRoles { get; set; }
        public List<RoleId>? BannedRoles { get; set; }
        public Dictionary<RoleId, int>? ManualCounts { get; set; }
        public string? PreviousSignature { get; set; }
    }

    public class BalanceResult
    {
        public Dictionary<RoleId, int> RoleCounts { get; set; } = new Dictionary<RoleId, int>();
        public SetupEvaluation Evaluation { get; set; } = new SetupEvaluation();
        public string Signature { get; set; } = string.Empty;
        public double ElapsedMs { get; set; }
    }

    public class PresetConfig
    {
        public Dictionary<RoleId, int> RoleCounts { get; set; } = new Dictionary<RoleId, int>();
        public AutoStyle AutoStyle { get; set; }
    }

    public class ExportedConfigResult
    {
        public string Json { get; set; } = string.Empty;
        public string Code { get; set; } = string.Empty;
    }

    public static class RoleBalancer
    {
        private const string ConfigCodePrefix = "MS3D-";
        private const int MaxSearchTrials = 160;
        private const int MaxLocalSwaps = 12;
        private const double SearchTimeBudgetMs = 7.5;

        private static int _rngSeedCounter;

        private static readonly RoleId[] AllRoles = (RoleId[])Enum.GetValues(typeof(RoleId));

        private static readonly RoleId[] BasicPool =
        {
            RoleId.Villager,
            RoleId.Bodyguard,
            RoleId.Hunter,
            RoleId.Witch,
            RoleId.Seer,
            RoleId.Cupid,
            RoleId.Werewolf
        };

        private static readonly RoleId[] TacticalPool =
        {
            RoleId.Villager,
            RoleId.Bodyguard,
            RoleId.Hunter,
            RoleId.Witch,
            RoleId.Seer,
            RoleId.Cupid,
            RoleId.Werewolf,
            RoleId.Elder,
            RoleId.Silencer,
            RoleId.Cursed,
            RoleId.WolfCub,
            RoleId.WolfSeer,
            RoleId.AlphaWolf
        };

        public static SetupEvaluation EvaluateSetup(IReadOnlyDictionary<RoleId, int> roleCounts, int targetPlayers)
        {
            var factionCounts = new Dictionary<Faction, int>();
            foreach (Faction faction in Enum.GetValues(typeof(Faction)))
            {
                factionCounts[faction] = 0;
            }

            int totalSlots = 0;
            int totalWeight = 0;

            if (roleCounts != null)
            {
                foreach (KeyValuePair<RoleId, int> kvp in roleCounts)
                {
                    if (kvp.Value <= 0)
                    {
                        continue;
                    }

                    var roleDef = RoleRegistry.Get(kvp.Key);
                    totalSlots += kvp.Value;
                    totalWeight += roleDef.Weight * kvp.Value;

                    if (factionCounts.TryGetValue(roleDef.Faction, out int currentFactionCount))
                    {
                        factionCounts[roleDef.Faction] = currentFactionCount + kvp.Value;
                    }
                    else
                    {
                        factionCounts[roleDef.Faction] = kvp.Value;
                    }
                }
            }

            BalanceStatus balanceStatus;
            if (totalWeight < -2)
            {
                balanceStatus = BalanceStatus.WolfFavored;
            }
            else if (totalWeight > 2)
            {
                balanceStatus = BalanceStatus.VillagerFavored;
            }
            else
            {
                balanceStatus = BalanceStatus.Balanced;
            }

            var warnings = new List<string>();
            int wolfCount = factionCounts.TryGetValue(Faction.Wolf, out int wolves) ? wolves : 0;

            if (targetPlayers < GameConstants.MinPlayers)
            {
                warnings.Add($"Cần tối thiểu {GameConstants.MinPlayers} người chơi để bắt đầu ván đấu.");
            }
            else if (targetPlayers > GameConstants.MaxPlayers)
            {
                warnings.Add($"Số người chơi vượt quá giới hạn tối đa ({GameConstants.MaxPlayers}).");
            }

            if (wolfCount <= 0)
            {
                warnings.Add("Đội hình phải có ít nhất 1 Ma Sói.");
            }
            else if (totalSlots > 0 && wolfCount >= totalSlots)
            {
                warnings.Add("Đội hình không thể chỉ toàn Ma Sói.");
            }

            if (totalSlots < targetPlayers)
            {
                warnings.Add($"Thiếu {targetPlayers - totalSlots} vai trò so với số người chơi ({totalSlots}/{targetPlayers}).");
            }
            else if (totalSlots > targetPlayers)
            {
                warnings.Add($"Thừa {totalSlots - targetPlayers} vai trò so với số người chơi ({totalSlots}/{targetPlayers}).");
            }

            if (Math.Abs(totalWeight) > 5)
            {
                if (totalWeight < -5)
                {
                    warnings.Add($"Đội hình đang nghiêng mạnh về phe Ma Sói (điểm cân bằng: {totalWeight}).");
                }
                else
                {
                    warnings.Add($"Đội hình đang nghiêng mạnh về phe Dân Làng (điểm cân bằng: +{totalWeight}).");
                }
            }

            bool isValidToStart =
                targetPlayers >= GameConstants.MinPlayers &&
                targetPlayers <= GameConstants.MaxPlayers &&
                totalSlots == targetPlayers &&
                wolfCount >= 1 &&
                wolfCount < totalSlots;

            return new SetupEvaluation
            {
                TotalSlots = totalSlots,
                TotalWeight = totalWeight,
                FactionCounts = factionCounts,
                BalanceStatus = balanceStatus,
                Warnings = warnings,
                IsValidToStart = isValidToStart
            };
        }

        public static string GetDeckSignature(IReadOnlyDictionary<RoleId, int> roleCounts)
        {
            if (roleCounts == null || roleCounts.Count == 0)
            {
                return string.Empty;
            }

            var activeEntries = new List<KeyValuePair<RoleId, int>>(roleCounts.Count);
            foreach (KeyValuePair<RoleId, int> kvp in roleCounts)
            {
                if (kvp.Value > 0)
                {
                    activeEntries.Add(kvp);
                }
            }

            if (activeEntries.Count == 0)
            {
                return string.Empty;
            }

            activeEntries.Sort((a, b) => ((int)a.Key).CompareTo((int)b.Key));

            var sb = new StringBuilder(activeEntries.Count * 14);
            for (int i = 0; i < activeEntries.Count; i++)
            {
                if (i > 0)
                {
                    sb.Append('|');
                }

                sb.Append(activeEntries[i].Key.ToString());
                sb.Append(':');
                sb.Append(activeEntries[i].Value.ToString(CultureInfo.InvariantCulture));
            }

            return sb.ToString();
        }

        public static PresetConfig GetPresetConfig(PresetId presetId, int playerCount)
        {
            int n = ClampInt(playerCount, GameConstants.MinPlayers, GameConstants.MaxPlayers);
            string key = presetId.ToString().ToLowerInvariant();

            switch (key)
            {
                case "tactical":
                case "advanced":
                case "strategic":
                case "mindgame":
                case "competitive":
                    return BuildTacticalPreset(n);

                case "chaos":
                case "party":
                case "mayhem":
                case "madness":
                case "hardcore":
                    return BuildChaosPreset(n);

                case "quick":
                case "fast":
                    return BuildQuickPreset(n);

                case "classic":
                case "basic":
                case "beginner":
                case "standard":
                default:
                    return BuildClassicPreset(n);
            }
        }

        public static BalanceResult BalanceRoles(BalanceOptions options)
        {
            var stopwatch = Stopwatch.StartNew();
            if (options == null)
            {
                options = new BalanceOptions { PlayerCount = GameConstants.MinPlayers };
            }

            int n = ClampInt(options.PlayerCount, GameConstants.MinPlayers, GameConstants.MaxPlayers);

            if (options.Mode == SetupMode.Manual)
            {
                var manualCounts = SanitizeRoleCounts(options.ManualCounts);
                SetupEvaluation manualEval = EvaluateSetup(manualCounts, n);
                string manualSig = GetDeckSignature(manualCounts);
                stopwatch.Stop();

                return new BalanceResult
                {
                    RoleCounts = manualCounts,
                    Evaluation = manualEval,
                    Signature = manualSig,
                    ElapsedMs = stopwatch.Elapsed.TotalMilliseconds
                };
            }

            int roleCount = AllRoles.Length;
            var roleToIndex = new Dictionary<RoleId, int>(roleCount);
            var factions = new Faction[roleCount];
            var weights = new int[roleCount];
            var stackable = new bool[roleCount];

            for (int i = 0; i < roleCount; i++)
            {
                RoleId id = AllRoles[i];
                roleToIndex[id] = i;
                var def = RoleRegistry.Get(id);
                factions[i] = def.Faction;
                weights[i] = def.Weight;
                stackable[i] = IsStackableRole(id);
            }

            int villagerIdx = roleToIndex[RoleId.Villager];
            int werewolfIdx = roleToIndex[RoleId.Werewolf];

            // Resolve pinned and banned sets
            var isPinned = new bool[roleCount];
            var isBanned = new bool[roleCount];

            if (options.RolePins != null)
            {
                foreach (KeyValuePair<RoleId, RolePinState> kvp in options.RolePins)
                {
                    if (!roleToIndex.TryGetValue(kvp.Key, out int idx))
                    {
                        continue;
                    }

                    if (kvp.Value == RolePinState.Pinned)
                    {
                        isPinned[idx] = true;
                        isBanned[idx] = false;
                    }
                    else if (kvp.Value == RolePinState.Banned)
                    {
                        isBanned[idx] = true;
                    }
                }
            }

            if (options.BannedRoles != null)
            {
                for (int i = 0; i < options.BannedRoles.Count; i++)
                {
                    if (roleToIndex.TryGetValue(options.BannedRoles[i], out int idx) && !isPinned[idx])
                    {
                        isBanned[idx] = true;
                    }
                }
            }

            if (options.PinnedRoles != null)
            {
                for (int i = 0; i < options.PinnedRoles.Count; i++)
                {
                    if (roleToIndex.TryGetValue(options.PinnedRoles[i], out int idx))
                    {
                        isPinned[idx] = true;
                        isBanned[idx] = false;
                    }
                }
            }

            // Collect pinned indices; guard against pinning more than N distinct roles
            var pinnedIndices = new List<int>(roleCount);
            for (int i = 0; i < roleCount; i++)
            {
                if (isPinned[i])
                {
                    pinnedIndices.Add(i);
                }
            }

            if (pinnedIndices.Count > n)
            {
                // Keep wolves first, then non-wolves, up to N
                var trimmedPins = new List<int>(n);
                for (int i = 0; i < pinnedIndices.Count && trimmedPins.Count < n; i++)
                {
                    if (factions[pinnedIndices[i]] == Faction.Wolf)
                    {
                        trimmedPins.Add(pinnedIndices[i]);
                    }
                }

                for (int i = 0; i < pinnedIndices.Count && trimmedPins.Count < n; i++)
                {
                    if (factions[pinnedIndices[i]] != Faction.Wolf)
                    {
                        trimmedPins.Add(pinnedIndices[i]);
                    }
                }

                Array.Clear(isPinned, 0, roleCount);
                pinnedIndices = trimmedPins;
                for (int i = 0; i < pinnedIndices.Count; i++)
                {
                    isPinned[pinnedIndices[i]] = true;
                }
            }

            int pinnedWolfCount = 0;
            int pinnedNeutralCount = 0;
            int pinnedVillagerCount = 0;
            for (int i = 0; i < pinnedIndices.Count; i++)
            {
                Faction f = factions[pinnedIndices[i]];
                if (f == Faction.Wolf)
                {
                    pinnedWolfCount++;
                }
                else if (f == Faction.Neutral)
                {
                    pinnedNeutralCount++;
                }
                else
                {
                    pinnedVillagerCount++;
                }
            }

            // Build style pool flags
            var inPool = new bool[roleCount];
            RoleId[] styleRoles = GetStylePool(options.Style);
            for (int i = 0; i < styleRoles.Length; i++)
            {
                if (roleToIndex.TryGetValue(styleRoles[i], out int idx))
                {
                    inPool[idx] = true;
                }
            }

            // Pinned roles are always allowed in the deck regardless of style
            for (int i = 0; i < pinnedIndices.Count; i++)
            {
                inPool[pinnedIndices[i]] = true;
            }

            // Wolf & neutral bounds with critical pin relaxation
            int baseMinWolves = Math.Max(1, n / 4);
            int baseMaxWolves = Math.Max(baseMinWolves, n / 3);
            int baseMaxNeutrals = n < 10 ? 1 : 2;

            int maxPossibleWolves = Math.Max(pinnedWolfCount, n - pinnedVillagerCount - pinnedNeutralCount);
            int effectiveMaxWolves = Math.Min(Math.Max(baseMaxWolves, pinnedWolfCount), maxPossibleWolves);
            int effectiveMinWolves = Math.Min(Math.Max(baseMinWolves, pinnedWolfCount), effectiveMaxWolves);

            int maxPossibleNeutrals = Math.Max(pinnedNeutralCount, n - pinnedVillagerCount - effectiveMinWolves);
            int effectiveMaxNeutrals = Math.Min(Math.Max(baseMaxNeutrals, pinnedNeutralCount), maxPossibleNeutrals);

            // Build available candidate lists (in pool and not banned)
            var specialWolves = new List<int>(4);
            var specialVillagers = new List<int>(10);
            var neutralCandidates = new List<int>(4);
            var swapAddCandidates = new List<int>(roleCount);

            for (int i = 0; i < roleCount; i++)
            {
                if (!inPool[i] || isBanned[i])
                {
                    continue;
                }

                swapAddCandidates.Add(i);

                if (factions[i] == Faction.Wolf)
                {
                    if (i != werewolfIdx && !isPinned[i])
                    {
                        specialWolves.Add(i);
                    }
                }
                else if (factions[i] == Faction.Neutral)
                {
                    if (!isPinned[i])
                    {
                        neutralCandidates.Add(i);
                    }
                }
                else
                {
                    if (i != villagerIdx && !isPinned[i])
                    {
                        specialVillagers.Add(i);
                    }
                }
            }

            // Emergency unban checks if all wolves or all villagers were banned
            bool allowWerewolf = inPool[werewolfIdx] && !isBanned[werewolfIdx];
            if (!allowWerewolf && pinnedWolfCount + specialWolves.Count < effectiveMinWolves)
            {
                allowWerewolf = true;
                if (!swapAddCandidates.Contains(werewolfIdx))
                {
                    swapAddCandidates.Add(werewolfIdx);
                }
            }

            bool allowVillager = inPool[villagerIdx] && !isBanned[villagerIdx];
            int maxNonVillagerSlots = effectiveMaxWolves + Math.Min(effectiveMaxNeutrals, pinnedNeutralCount + neutralCandidates.Count) + pinnedVillagerCount + specialVillagers.Count;
            if (!allowVillager && maxNonVillagerSlots < n)
            {
                allowVillager = true;
                if (!swapAddCandidates.Contains(villagerIdx))
                {
                    swapAddCandidates.Add(villagerIdx);
                }
            }

            // Effective wolf cap if werewolf is banned and only limited unique wolves remain
            int maxAvailableWolves = allowWerewolf
                ? effectiveMaxWolves
                : Math.Min(effectiveMaxWolves, pinnedWolfCount + specialWolves.Count);
            effectiveMaxWolves = Math.Max(pinnedWolfCount, maxAvailableWolves);
            effectiveMinWolves = Math.Min(effectiveMinWolves, effectiveMaxWolves);

            var rng = CreateRandom();
            var counts = new int[roleCount];
            int[]? bestOverallCounts = null;
            int bestOverallAbsWeight = int.MaxValue;
            string bestOverallSig = string.Empty;

            int[]? bestNonPrevCounts = null;
            int bestNonPrevAbsWeight = int.MaxValue;
            string bestNonPrevSig = string.Empty;

            bool hasPrevSig = !string.IsNullOrEmpty(options.PreviousSignature);
            var tempShuffle = new List<int>(roleCount);
            var sigBuilder = new StringBuilder(128);

            for (int trial = 0; trial < MaxSearchTrials; trial++)
            {
                if (trial > 0 && stopwatch.Elapsed.TotalMilliseconds >= SearchTimeBudgetMs)
                {
                    break;
                }

                Array.Clear(counts, 0, roleCount);
                int slotsUsed = 0;
                int wolvesUsed = 0;
                int neutralsUsed = 0;
                int totalWeight = 0;

                // 1. Place pinned roles
                for (int i = 0; i < pinnedIndices.Count; i++)
                {
                    int idx = pinnedIndices[i];
                    counts[idx] = 1;
                    slotsUsed++;
                    totalWeight += weights[idx];

                    if (factions[idx] == Faction.Wolf)
                    {
                        wolvesUsed++;
                    }
                    else if (factions[idx] == Faction.Neutral)
                    {
                        neutralsUsed++;
                    }
                }

                // 2. Place wolves up to targetWolves
                int targetWolves = effectiveMinWolves == effectiveMaxWolves
                    ? effectiveMinWolves
                    : rng.Next(effectiveMinWolves, effectiveMaxWolves + 1);
                int wolvesToAdd = Math.Max(0, Math.Min(targetWolves - wolvesUsed, n - slotsUsed));

                if (wolvesToAdd > 0)
                {
                    int maxSpecialWolvesToAdd = Math.Min(wolvesToAdd, specialWolves.Count);
                    int desiredSpecialWolves = 0;

                    if (maxSpecialWolvesToAdd > 0)
                    {
                        if (!allowWerewolf)
                        {
                            desiredSpecialWolves = maxSpecialWolvesToAdd;
                        }
                        else
                        {
                            // Favor a realistic mix of special wolves and standard werewolves
                            int upperSpecial = Math.Min(maxSpecialWolvesToAdd, Math.Max(1, wolvesToAdd - (wolvesToAdd >= 3 ? 1 : 0)));
                            desiredSpecialWolves = rng.Next(0, upperSpecial + 1);
                        }
                    }

                    if (desiredSpecialWolves > 0)
                    {
                        CopyAndShuffle(specialWolves, tempShuffle, rng);
                        for (int i = 0; i < desiredSpecialWolves && wolvesToAdd > 0 && slotsUsed < n; i++)
                        {
                            int idx = tempShuffle[i];
                            if (counts[idx] == 0)
                            {
                                counts[idx] = 1;
                                slotsUsed++;
                                wolvesUsed++;
                                wolvesToAdd--;
                                totalWeight += weights[idx];
                            }
                        }
                    }

                    if (wolvesToAdd > 0 && slotsUsed < n)
                    {
                        int addCount = Math.Min(wolvesToAdd, n - slotsUsed);
                        counts[werewolfIdx] += addCount;
                        slotsUsed += addCount;
                        wolvesUsed += addCount;
                        totalWeight += weights[werewolfIdx] * addCount;
                    }
                }

                // 3. Place optional neutrals (within effectiveMaxNeutrals)
                int remainingAfterWolves = n - slotsUsed;
                int maxExtraNeutrals = Math.Min(
                    Math.Max(0, effectiveMaxNeutrals - neutralsUsed),
                    Math.Min(neutralCandidates.Count, remainingAfterWolves));

                if (maxExtraNeutrals > 0)
                {
                    int extraNeutrals = rng.Next(0, maxExtraNeutrals + 1);
                    if (extraNeutrals > 0)
                    {
                        CopyAndShuffle(neutralCandidates, tempShuffle, rng);
                        for (int i = 0; i < extraNeutrals && slotsUsed < n; i++)
                        {
                            int idx = tempShuffle[i];
                            if (counts[idx] == 0)
                            {
                                counts[idx] = 1;
                                slotsUsed++;
                                neutralsUsed++;
                                totalWeight += weights[idx];
                            }
                        }
                    }
                }

                // 4. Fill remaining slots with Villager faction roles
                int remainingForVillagers = n - slotsUsed;
                if (remainingForVillagers > 0)
                {
                    int maxSpecialVillagers = Math.Min(remainingForVillagers, specialVillagers.Count);
                    if (maxSpecialVillagers > 0)
                    {
                        int minSpecial = allowVillager
                            ? Math.Min(maxSpecialVillagers, Math.Max(1, Math.Min(2, remainingForVillagers)))
                            : maxSpecialVillagers;
                        int targetSpecial = minSpecial >= maxSpecialVillagers
                            ? maxSpecialVillagers
                            : rng.Next(minSpecial, maxSpecialVillagers + 1);

                        CopyAndShuffle(specialVillagers, tempShuffle, rng);
                        for (int i = 0; i < targetSpecial && slotsUsed < n; i++)
                        {
                            int idx = tempShuffle[i];
                            if (counts[idx] == 0)
                            {
                                counts[idx] = 1;
                                slotsUsed++;
                                totalWeight += weights[idx];
                            }
                        }
                    }

                    if (slotsUsed < n)
                    {
                        int fillCount = n - slotsUsed;
                        counts[villagerIdx] += fillCount;
                        slotsUsed += fillCount;
                        totalWeight += weights[villagerIdx] * fillCount;
                    }
                }

                // 5. Greedy local swap refinement (up to 12 swaps to minimize |totalWeight|)
                for (int swapStep = 0; swapStep < MaxLocalSwaps && totalWeight != 0; swapStep++)
                {
                    int currentAbs = Math.Abs(totalWeight);
                    int bestSwapRemove = -1;
                    int bestSwapAdd = -1;
                    int bestSwapAbs = currentAbs;
                    int equalBestCount = 0;

                    for (int removeIdx = 0; removeIdx < roleCount; removeIdx++)
                    {
                        int curRemoveCount = counts[removeIdx];
                        if (curRemoveCount <= 0)
                        {
                            continue;
                        }

                        // Cannot drop a pinned role below 1
                        if (curRemoveCount == 1 && isPinned[removeIdx])
                        {
                            continue;
                        }

                        Faction removeFaction = factions[removeIdx];
                        int removeWeight = weights[removeIdx];

                        for (int a = 0; a < swapAddCandidates.Count; a++)
                        {
                            int addIdx = swapAddCandidates[a];
                            if (addIdx == removeIdx)
                            {
                                continue;
                            }

                            if (!stackable[addIdx] && counts[addIdx] > 0)
                            {
                                continue;
                            }

                            if (addIdx == werewolfIdx && !allowWerewolf)
                            {
                                continue;
                            }

                            if (addIdx == villagerIdx && !allowVillager)
                            {
                                continue;
                            }

                            Faction addFaction = factions[addIdx];
                            int newWolves = wolvesUsed + (addFaction == Faction.Wolf ? 1 : 0) - (removeFaction == Faction.Wolf ? 1 : 0);
                            if (newWolves < effectiveMinWolves || newWolves > effectiveMaxWolves)
                            {
                                continue;
                            }

                            int newNeutrals = neutralsUsed + (addFaction == Faction.Neutral ? 1 : 0) - (removeFaction == Faction.Neutral ? 1 : 0);
                            if (newNeutrals < pinnedNeutralCount || newNeutrals > effectiveMaxNeutrals)
                            {
                                continue;
                            }

                            int candidateWeight = totalWeight - removeWeight + weights[addIdx];
                            int candidateAbs = Math.Abs(candidateWeight);

                            if (candidateAbs < bestSwapAbs)
                            {
                                bestSwapAbs = candidateAbs;
                                bestSwapRemove = removeIdx;
                                bestSwapAdd = addIdx;
                                equalBestCount = 1;
                            }
                            else if (candidateAbs == bestSwapAbs && bestSwapAbs < currentAbs)
                            {
                                equalBestCount++;
                                if (rng.Next(equalBestCount) == 0)
                                {
                                    bestSwapRemove = removeIdx;
                                    bestSwapAdd = addIdx;
                                }
                            }
                        }
                    }

                    if (bestSwapRemove < 0 || bestSwapAdd < 0)
                    {
                        break;
                    }

                    counts[bestSwapRemove]--;
                    counts[bestSwapAdd]++;
                    totalWeight = totalWeight - weights[bestSwapRemove] + weights[bestSwapAdd];

                    if (factions[bestSwapRemove] == Faction.Wolf) wolvesUsed--;
                    else if (factions[bestSwapRemove] == Faction.Neutral) neutralsUsed--;

                    if (factions[bestSwapAdd] == Faction.Wolf) wolvesUsed++;
                    else if (factions[bestSwapAdd] == Faction.Neutral) neutralsUsed++;
                }

                // 6. Score trial and record best candidates
                int finalAbsWeight = Math.Abs(totalWeight);
                string trialSig = BuildSignatureFromCounts(counts, sigBuilder);
                bool matchesPrevious = hasPrevSig && string.Equals(trialSig, options.PreviousSignature, StringComparison.Ordinal);

                if (bestOverallCounts == null ||
                    finalAbsWeight < bestOverallAbsWeight ||
                    (finalAbsWeight == bestOverallAbsWeight && rng.Next(4) == 0))
                {
                    bestOverallAbsWeight = finalAbsWeight;
                    bestOverallSig = trialSig;
                    bestOverallCounts ??= new int[roleCount];
                    Array.Copy(counts, bestOverallCounts, roleCount);
                }

                if (!matchesPrevious &&
                    (bestNonPrevCounts == null ||
                     finalAbsWeight < bestNonPrevAbsWeight ||
                     (finalAbsWeight == bestNonPrevAbsWeight && rng.Next(3) == 0)))
                {
                    bestNonPrevAbsWeight = finalAbsWeight;
                    bestNonPrevSig = trialSig;
                    bestNonPrevCounts ??= new int[roleCount];
                    Array.Copy(counts, bestNonPrevCounts, roleCount);
                }
            }

            // Prefer a fresh signature when rerolling if it stays well balanced
            int[] chosenCounts;
            string chosenSig;
            if (bestNonPrevCounts != null &&
                (bestOverallCounts == null || bestNonPrevAbsWeight <= bestOverallAbsWeight + 2))
            {
                chosenCounts = bestNonPrevCounts;
                chosenSig = bestNonPrevSig;
            }
            else
            {
                chosenCounts = bestOverallCounts ?? counts;
                chosenSig = bestOverallCounts != null ? bestOverallSig : BuildSignatureFromCounts(chosenCounts, sigBuilder);
            }

            var resultRoleCounts = new Dictionary<RoleId, int>(roleCount);
            for (int i = 0; i < roleCount; i++)
            {
                if (chosenCounts[i] > 0)
                {
                    resultRoleCounts[AllRoles[i]] = chosenCounts[i];
                }
            }

            SetupEvaluation evaluation = EvaluateSetup(resultRoleCounts, n);
            stopwatch.Stop();

            return new BalanceResult
            {
                RoleCounts = resultRoleCounts,
                Evaluation = evaluation,
                Signature = chosenSig,
                ElapsedMs = stopwatch.Elapsed.TotalMilliseconds
            };
        }

        public static ExportedConfigResult ExportSetupConfig(RoomSettings settings)
        {
            if (settings == null)
            {
                throw new ArgumentNullException(nameof(settings), "Cấu hình phòng không được để trống.");
            }

            var sb = new StringBuilder(512);
            sb.Append('{');

            sb.Append("\"setupMode\":");
            AppendJsonString(sb, ToCamelCase(settings.SetupMode.ToString()));

            sb.Append(",\"autoStyle\":");
            AppendJsonString(sb, ToCamelCase(settings.AutoStyle.ToString()));

            sb.Append(",\"discussionTimeSec\":");
            sb.Append(settings.DiscussionTimeSec.ToString(CultureInfo.InvariantCulture));

            sb.Append(",\"nightActionTimeSec\":");
            sb.Append(settings.NightActionTimeSec.ToString(CultureInfo.InvariantCulture));

            sb.Append(",\"votingTimeSec\":");
            sb.Append(settings.VotingTimeSec.ToString(CultureInfo.InvariantCulture));

            sb.Append(",\"revealRoleOnDeath\":");
            sb.Append(settings.RevealRoleOnDeath ? "true" : "false");

            sb.Append(",\"rules\":");
            AppendRulesJson(sb, settings.Rules);

            sb.Append(",\"roleCounts\":");
            AppendRoleCountsJson(sb, settings.RoleCounts);

            sb.Append(",\"rolePins\":");
            AppendRolePinsJson(sb, settings.RolePins);

            sb.Append('}');

            string json = sb.ToString();
            string code = ConfigCodePrefix + EncodeBase64Url(Encoding.UTF8.GetBytes(json));

            return new ExportedConfigResult
            {
                Json = json,
                Code = code
            };
        }

        public static RoomSettings ImportSetupConfig(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                throw new ArgumentException("Dữ liệu cấu hình không được để trống.", nameof(raw));
            }

            string trimmed = raw.Trim();
            string json;

            if (trimmed.StartsWith(ConfigCodePrefix, StringComparison.OrdinalIgnoreCase))
            {
                string encoded = trimmed.Substring(ConfigCodePrefix.Length).Trim();
                if (encoded.Length == 0)
                {
                    throw new ArgumentException("Mã cấu hình MS3D không hợp lệ hoặc bị trống.", nameof(raw));
                }

                byte[] bytes = DecodeBase64Url(encoded);
                try
                {
                    var strictUtf8 = new UTF8Encoding(false, true);
                    json = strictUtf8.GetString(bytes);
                }
                catch (DecoderFallbackException)
                {
                    throw new ArgumentException("Mã cấu hình MS3D không chứa dữ liệu UTF-8 hợp lệ.", nameof(raw));
                }
            }
            else
            {
                json = trimmed;
            }

            object? parsedRoot = MiniJsonParser.Parse(json);
            if (!(parsedRoot is Dictionary<string, object?> root))
            {
                throw new ArgumentException("Cấu hình JSON phải là một đối tượng hợp lệ ({...}).", nameof(raw));
            }

            var settings = new RoomSettings();
            int matchedKeys = 0;

            if (TryGetIgnoreCase(root, "setupMode", out object? setupModeObj))
            {
                matchedKeys++;
                string modeStr = RequireString(setupModeObj, "setupMode");
                if (!TryParseEnumStrict(modeStr, out SetupMode parsedMode))
                {
                    throw new ArgumentException($"Giá trị setupMode không hợp lệ: '{modeStr}'.");
                }

                settings.SetupMode = parsedMode;
            }

            if (TryGetIgnoreCase(root, "autoStyle", out object? autoStyleObj))
            {
                matchedKeys++;
                string styleStr = RequireString(autoStyleObj, "autoStyle");
                if (!TryParseEnumStrict(styleStr, out AutoStyle parsedStyle))
                {
                    throw new ArgumentException($"Giá trị autoStyle không hợp lệ: '{styleStr}'.");
                }

                settings.AutoStyle = parsedStyle;
            }

            if (TryGetIgnoreCase(root, "discussionTimeSec", out object? discussionObj))
            {
                matchedKeys++;
                int sec = RequireIntInRange(discussionObj, "discussionTimeSec", 5, 1800);
                settings.DiscussionTimeSec = sec;
            }

            if (TryGetIgnoreCase(root, "nightActionTimeSec", out object? nightObj))
            {
                matchedKeys++;
                int sec = RequireIntInRange(nightObj, "nightActionTimeSec", 5, 600);
                settings.NightActionTimeSec = sec;
            }

            if (TryGetIgnoreCase(root, "votingTimeSec", out object? votingObj))
            {
                matchedKeys++;
                int sec = RequireIntInRange(votingObj, "votingTimeSec", 5, 600);
                settings.VotingTimeSec = sec;
            }

            if (TryGetIgnoreCase(root, "revealRoleOnDeath", out object? revealObj))
            {
                matchedKeys++;
                settings.RevealRoleOnDeath = RequireBool(revealObj, "revealRoleOnDeath");
            }

            if (TryGetIgnoreCase(root, "rules", out object? rulesObj))
            {
                matchedKeys++;
                if (!(rulesObj is Dictionary<string, object?> rulesDict))
                {
                    throw new ArgumentException("Trường 'rules' phải là một đối tượng JSON hợp lệ.");
                }

                ApplyRulesFromJson(settings, rulesDict);
            }

            if (TryGetIgnoreCase(root, "roleCounts", out object? roleCountsObj))
            {
                matchedKeys++;
                if (!(roleCountsObj is Dictionary<string, object?> roleCountsDict))
                {
                    throw new ArgumentException("Trường 'roleCounts' phải là một đối tượng JSON hợp lệ.");
                }

                var roleCounts = new Dictionary<RoleId, int>(roleCountsDict.Count);
                foreach (KeyValuePair<string, object?> kvp in roleCountsDict)
                {
                    if (!TryParseEnumStrict(kvp.Key, out RoleId roleId))
                    {
                        throw new ArgumentException($"Vai trò không hợp lệ trong 'roleCounts': '{kvp.Key}'.");
                    }

                    int count = RequireIntInRange(kvp.Value, $"roleCounts.{kvp.Key}", 0, GameConstants.MaxPlayers);
                    if (count > 0)
                    {
                        roleCounts[roleId] = count;
                    }
                }

                settings.RoleCounts = roleCounts;
            }

            if (TryGetIgnoreCase(root, "rolePins", out object? rolePinsObj))
            {
                matchedKeys++;
                if (!(rolePinsObj is Dictionary<string, object?> rolePinsDict))
                {
                    throw new ArgumentException("Trường 'rolePins' phải là một đối tượng JSON hợp lệ.");
                }

                var rolePins = new Dictionary<RoleId, RolePinState>(rolePinsDict.Count);
                foreach (KeyValuePair<string, object?> kvp in rolePinsDict)
                {
                    if (!TryParseEnumStrict(kvp.Key, out RoleId roleId))
                    {
                        throw new ArgumentException($"Vai trò không hợp lệ trong 'rolePins': '{kvp.Key}'.");
                    }

                    string pinStr = RequireString(kvp.Value, $"rolePins.{kvp.Key}");
                    if (!TryParseEnumStrict(pinStr, out RolePinState pinState))
                    {
                        throw new ArgumentException($"Trạng thái ghim không hợp lệ cho vai trò '{kvp.Key}': '{pinStr}'.");
                    }

                    rolePins[roleId] = pinState;
                }

                settings.RolePins = rolePins;
            }

            if (matchedKeys == 0)
            {
                throw new ArgumentException("Dữ liệu cấu hình không chứa bất kỳ khóa cài đặt phòng hợp lệ nào.");
            }

            return settings;
        }

        private static PresetConfig BuildClassicPreset(int n)
        {
            var specialVillagers = new List<RoleId> { RoleId.Seer, RoleId.Bodyguard };
            if (n >= 6) specialVillagers.Add(RoleId.Witch);
            if (n >= 8) specialVillagers.Add(RoleId.Hunter);
            if (n >= 10) specialVillagers.Add(RoleId.Cupid);

            return AssembleCuratedPreset(
                n,
                AutoStyle.Basic,
                specialWolves: Array.Empty<RoleId>(),
                neutrals: Array.Empty<RoleId>(),
                specialVillagers: specialVillagers);
        }

        private static PresetConfig BuildQuickPreset(int n)
        {
            var specialVillagers = new List<RoleId> { RoleId.Seer };
            if (n >= 6) specialVillagers.Add(RoleId.Hunter);
            if (n >= 9) specialVillagers.Add(RoleId.Bodyguard);
            if (n >= 12) specialVillagers.Add(RoleId.Witch);

            return AssembleCuratedPreset(
                n,
                AutoStyle.Basic,
                specialWolves: Array.Empty<RoleId>(),
                neutrals: Array.Empty<RoleId>(),
                specialVillagers: specialVillagers);
        }

        private static PresetConfig BuildTacticalPreset(int n)
        {
            var specialWolves = new List<RoleId>();
            if (n >= 6) specialWolves.Add(RoleId.WolfSeer);
            if (n >= 9) specialWolves.Add(RoleId.AlphaWolf);
            if (n >= 13) specialWolves.Add(RoleId.WolfCub);

            var specialVillagers = new List<RoleId> { RoleId.Seer, RoleId.Bodyguard };
            if (n >= 6) specialVillagers.Add(RoleId.Witch);
            if (n >= 7) specialVillagers.Add(RoleId.Hunter);
            if (n >= 9) specialVillagers.Add(RoleId.Elder);
            if (n >= 11) specialVillagers.Add(RoleId.Silencer);
            if (n >= 13) specialVillagers.Add(RoleId.Cursed);
            if (n >= 15) specialVillagers.Add(RoleId.Cupid);

            return AssembleCuratedPreset(
                n,
                AutoStyle.Tactical,
                specialWolves: specialWolves,
                neutrals: Array.Empty<RoleId>(),
                specialVillagers: specialVillagers);
        }

        private static PresetConfig BuildChaosPreset(int n)
        {
            var specialWolves = new List<RoleId>();
            if (n >= 6) specialWolves.Add(RoleId.AlphaWolf);
            if (n >= 9) specialWolves.Add(RoleId.WolfSeer);
            if (n >= 12) specialWolves.Add(RoleId.WolfCub);

            var neutralPool = new List<RoleId>();
            for (int i = 0; i < AllRoles.Length; i++)
            {
                if (RoleRegistry.Get(AllRoles[i]).Faction == Faction.Neutral)
                {
                    neutralPool.Add(AllRoles[i]);
                }
            }

            int maxNeutrals = n < 10 ? 1 : 2;
            var chosenNeutrals = new List<RoleId>(maxNeutrals);
            for (int i = 0; i < neutralPool.Count && chosenNeutrals.Count < maxNeutrals; i++)
            {
                chosenNeutrals.Add(neutralPool[i]);
            }

            var specialVillagers = new List<RoleId> { RoleId.Seer, RoleId.Witch };
            if (n >= 6) specialVillagers.Add(RoleId.Hunter);
            if (n >= 8) specialVillagers.Add(RoleId.Cupid);
            if (n >= 9) specialVillagers.Add(RoleId.Bodyguard);
            if (n >= 11) specialVillagers.Add(RoleId.Cursed);
            if (n >= 13) specialVillagers.Add(RoleId.Silencer);
            if (n >= 15) specialVillagers.Add(RoleId.Elder);

            return AssembleCuratedPreset(
                n,
                AutoStyle.Chaos,
                specialWolves: specialWolves,
                neutrals: chosenNeutrals,
                specialVillagers: specialVillagers);
        }

        private static PresetConfig AssembleCuratedPreset(
            int n,
            AutoStyle style,
            IReadOnlyList<RoleId> specialWolves,
            IReadOnlyList<RoleId> neutrals,
            IReadOnlyList<RoleId> specialVillagers)
        {
            int minWolves = Math.Max(1, n / 4);
            int maxWolves = Math.Max(minWolves, n / 3);

            Dictionary<RoleId, int>? bestCounts = null;
            int bestAbsWeight = int.MaxValue;

            for (int wolfTotal = minWolves; wolfTotal <= maxWolves; wolfTotal++)
            {
                var candidate = new Dictionary<RoleId, int>();
                int used = 0;

                int specialWolfCount = Math.Min(wolfTotal, specialWolves.Count);
                for (int i = 0; i < specialWolfCount; i++)
                {
                    candidate[specialWolves[i]] = 1;
                    used++;
                }

                int plainWolves = wolfTotal - specialWolfCount;
                if (plainWolves > 0)
                {
                    candidate[RoleId.Werewolf] = plainWolves;
                    used += plainWolves;
                }

                for (int i = 0; i < neutrals.Count && used < n; i++)
                {
                    candidate[neutrals[i]] = 1;
                    used++;
                }

                for (int i = 0; i < specialVillagers.Count && used < n; i++)
                {
                    candidate[specialVillagers[i]] = 1;
                    used++;
                }

                if (used < n)
                {
                    candidate[RoleId.Villager] = n - used;
                    used = n;
                }

                SetupEvaluation eval = EvaluateSetup(candidate, n);
                int absWeight = Math.Abs(eval.TotalWeight);
                if (bestCounts == null || absWeight < bestAbsWeight)
                {
                    bestAbsWeight = absWeight;
                    bestCounts = candidate;
                }
            }

            return new PresetConfig
            {
                RoleCounts = bestCounts ?? new Dictionary<RoleId, int>(),
                AutoStyle = style
            };
        }

        private static RoleId[] GetStylePool(AutoStyle style)
        {
            switch (style)
            {
                case AutoStyle.Basic:
                    return BasicPool;
                case AutoStyle.Tactical:
                    return TacticalPool;
                case AutoStyle.Chaos:
                default:
                    return AllRoles;
            }
        }

        private static bool IsStackableRole(RoleId roleId)
        {
            return roleId == RoleId.Villager || roleId == RoleId.Werewolf;
        }

        private static Dictionary<RoleId, int> SanitizeRoleCounts(Dictionary<RoleId, int>? source)
        {
            var result = new Dictionary<RoleId, int>();
            if (source == null)
            {
                return result;
            }

            foreach (KeyValuePair<RoleId, int> kvp in source)
            {
                if (kvp.Value > 0)
                {
                    result[kvp.Key] = kvp.Value;
                }
            }

            return result;
        }

        private static string BuildSignatureFromCounts(int[] counts, StringBuilder sb)
        {
            sb.Clear();
            bool first = true;
            for (int i = 0; i < counts.Length; i++)
            {
                if (counts[i] <= 0)
                {
                    continue;
                }

                if (!first)
                {
                    sb.Append('|');
                }

                first = false;
                sb.Append(AllRoles[i].ToString());
                sb.Append(':');
                sb.Append(counts[i].ToString(CultureInfo.InvariantCulture));
            }

            return sb.ToString();
        }

        private static void CopyAndShuffle(List<int> source, List<int> dest, Random rng)
        {
            dest.Clear();
            for (int i = 0; i < source.Count; i++)
            {
                dest.Add(source[i]);
            }

            for (int i = dest.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                int tmp = dest[i];
                dest[i] = dest[j];
                dest[j] = tmp;
            }
        }

        private static Random CreateRandom()
        {
            int counter = Interlocked.Increment(ref _rngSeedCounter);
            int seed = Environment.TickCount ^ (counter * 7919) ^ Guid.NewGuid().GetHashCode();
            return new Random(seed);
        }

        private static int ClampInt(int value, int min, int max)
        {
            if (value < min) return min;
            if (value > max) return max;
            return value;
        }

        private static string ToCamelCase(string value)
        {
            if (string.IsNullOrEmpty(value))
            {
                return string.Empty;
            }

            if (char.IsLower(value[0]))
            {
                return value;
            }

            if (value.Length == 1)
            {
                return value.ToLowerInvariant();
            }

            return char.ToLowerInvariant(value[0]) + value.Substring(1);
        }

        private static void AppendJsonString(StringBuilder sb, string value)
        {
            sb.Append('"');
            for (int i = 0; i < value.Length; i++)
            {
                char c = value[i];
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\b': sb.Append("\\b"); break;
                    case '\f': sb.Append("\\f"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (c < 0x20)
                        {
                            sb.Append("\\u");
                            sb.Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                        }
                        else
                        {
                            sb.Append(c);
                        }
                        break;
                }
            }
            sb.Append('"');
        }

        private static void AppendRulesJson(StringBuilder sb, object? rules)
        {
            sb.Append('{');
            if (rules != null)
            {
                PropertyInfo[] props = rules.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance);
                bool first = true;
                for (int i = 0; i < props.Length; i++)
                {
                    PropertyInfo prop = props[i];
                    if (!prop.CanRead || prop.GetIndexParameters().Length > 0)
                    {
                        continue;
                    }

                    object? val = prop.GetValue(rules);
                    if (!first)
                    {
                        sb.Append(',');
                    }

                    first = false;
                    AppendJsonString(sb, ToCamelCase(prop.Name));
                    sb.Append(':');
                    AppendJsonValue(sb, val);
                }
            }
            sb.Append('}');
        }

        private static void AppendJsonValue(StringBuilder sb, object? value)
        {
            if (value == null)
            {
                sb.Append("null");
                return;
            }

            if (value is bool b)
            {
                sb.Append(b ? "true" : "false");
                return;
            }

            if (value is int i)
            {
                sb.Append(i.ToString(CultureInfo.InvariantCulture));
                return;
            }

            if (value is long l)
            {
                sb.Append(l.ToString(CultureInfo.InvariantCulture));
                return;
            }

            if (value is float f)
            {
                sb.Append(f.ToString("R", CultureInfo.InvariantCulture));
                return;
            }

            if (value is double d)
            {
                sb.Append(d.ToString("R", CultureInfo.InvariantCulture));
                return;
            }

            if (value is Enum e)
            {
                AppendJsonString(sb, ToCamelCase(e.ToString()));
                return;
            }

            if (value is string s)
            {
                AppendJsonString(sb, s);
                return;
            }

            AppendJsonString(sb, Convert.ToString(value, CultureInfo.InvariantCulture) ?? string.Empty);
        }

        private static void AppendRoleCountsJson(StringBuilder sb, Dictionary<RoleId, int>? roleCounts)
        {
            sb.Append('{');
            if (roleCounts != null && roleCounts.Count > 0)
            {
                var entries = new List<KeyValuePair<RoleId, int>>(roleCounts.Count);
                foreach (KeyValuePair<RoleId, int> kvp in roleCounts)
                {
                    if (kvp.Value > 0)
                    {
                        entries.Add(kvp);
                    }
                }

                entries.Sort((a, b) => ((int)a.Key).CompareTo((int)b.Key));
                for (int i = 0; i < entries.Count; i++)
                {
                    if (i > 0)
                    {
                        sb.Append(',');
                    }

                    AppendJsonString(sb, ToCamelCase(entries[i].Key.ToString()));
                    sb.Append(':');
                    sb.Append(entries[i].Value.ToString(CultureInfo.InvariantCulture));
                }
            }
            sb.Append('}');
        }

        private static void AppendRolePinsJson(StringBuilder sb, Dictionary<RoleId, RolePinState>? rolePins)
        {
            sb.Append('{');
            if (rolePins != null && rolePins.Count > 0)
            {
                var entries = new List<KeyValuePair<RoleId, RolePinState>>(rolePins.Count);
                foreach (KeyValuePair<RoleId, RolePinState> kvp in rolePins)
                {
                    if (kvp.Value == RolePinState.Pinned || kvp.Value == RolePinState.Banned)
                    {
                        entries.Add(kvp);
                    }
                }

                entries.Sort((a, b) => ((int)a.Key).CompareTo((int)b.Key));
                for (int i = 0; i < entries.Count; i++)
                {
                    if (i > 0)
                    {
                        sb.Append(',');
                    }

                    AppendJsonString(sb, ToCamelCase(entries[i].Key.ToString()));
                    sb.Append(':');
                    AppendJsonString(sb, ToCamelCase(entries[i].Value.ToString()));
                }
            }
            sb.Append('}');
        }

        private static void ApplyRulesFromJson(RoomSettings settings, Dictionary<string, object?> rulesDict)
        {
            PropertyInfo? rulesProperty = typeof(RoomSettings).GetProperty(nameof(RoomSettings.Rules), BindingFlags.Public | BindingFlags.Instance);
            if (rulesProperty == null)
            {
                return;
            }

            object? rulesObj = rulesProperty.GetValue(settings);
            if (rulesObj == null)
            {
                rulesObj = Activator.CreateInstance(rulesProperty.PropertyType);
                if (rulesObj == null)
                {
                    return;
                }

                if (rulesProperty.CanWrite)
                {
                    rulesProperty.SetValue(settings, rulesObj);
                }
            }

            PropertyInfo[] props = rulesObj.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance);
            var propMap = new Dictionary<string, PropertyInfo>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < props.Length; i++)
            {
                PropertyInfo p = props[i];
                if (p.CanWrite && p.GetIndexParameters().Length == 0)
                {
                    propMap[p.Name] = p;
                }
            }

            foreach (KeyValuePair<string, object?> kvp in rulesDict)
            {
                string lookupKey = kvp.Key.IndexOf('_') >= 0 ? kvp.Key.Replace("_", string.Empty) : kvp.Key;
                if (!propMap.TryGetValue(lookupKey, out PropertyInfo? prop))
                {
                    continue;
                }

                Type targetType = Nullable.GetUnderlyingType(prop.PropertyType) ?? prop.PropertyType;
                object? rawVal = kvp.Value;

                if (rawVal == null)
                {
                    if (!prop.PropertyType.IsValueType || Nullable.GetUnderlyingType(prop.PropertyType) != null)
                    {
                        prop.SetValue(rulesObj, null);
                        continue;
                    }

                    throw new ArgumentException($"Giá trị của quy tắc 'rules.{kvp.Key}' không được là null.");
                }

                if (targetType == typeof(bool))
                {
                    prop.SetValue(rulesObj, RequireBool(rawVal, $"rules.{kvp.Key}"));
                }
                else if (targetType == typeof(int))
                {
                    prop.SetValue(rulesObj, RequireIntInRange(rawVal, $"rules.{kvp.Key}", int.MinValue, int.MaxValue));
                }
                else if (targetType == typeof(long))
                {
                    if (rawVal is long lVal)
                    {
                        prop.SetValue(rulesObj, lVal);
                    }
                    else
                    {
                        throw new ArgumentException($"Giá trị của quy tắc 'rules.{kvp.Key}' phải là số nguyên.");
                    }
                }
                else if (targetType == typeof(float))
                {
                    prop.SetValue(rulesObj, (float)RequireDouble(rawVal, $"rules.{kvp.Key}"));
                }
                else if (targetType == typeof(double))
                {
                    prop.SetValue(rulesObj, RequireDouble(rawVal, $"rules.{kvp.Key}"));
                }
                else if (targetType == typeof(string))
                {
                    prop.SetValue(rulesObj, RequireString(rawVal, $"rules.{kvp.Key}"));
                }
                else if (targetType.IsEnum)
                {
                    string enumStr = RequireString(rawVal, $"rules.{kvp.Key}");
                    object? enumVal = ParseEnumDynamicStrict(targetType, enumStr);
                    if (enumVal == null)
                    {
                        throw new ArgumentException($"Giá trị enum không hợp lệ cho quy tắc 'rules.{kvp.Key}': '{enumStr}'.");
                    }

                    prop.SetValue(rulesObj, enumVal);
                }
            }
        }

        private static string EncodeBase64Url(byte[] bytes)
        {
            return Convert.ToBase64String(bytes)
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');
        }

        private static byte[] DecodeBase64Url(string base64Url)
        {
            string normalized = base64Url.Replace('-', '+').Replace('_', '/');
            int mod = normalized.Length % 4;
            if (mod == 1)
            {
                throw new ArgumentException("Mã cấu hình MS3D bị lỗi định dạng Base64Url.");
            }

            if (mod == 2)
            {
                normalized += "==";
            }
            else if (mod == 3)
            {
                normalized += "=";
            }

            try
            {
                return Convert.FromBase64String(normalized);
            }
            catch (FormatException)
            {
                throw new ArgumentException("Không thể giải mã chuỗi cấu hình MS3D (Base64Url không hợp lệ).");
            }
        }

        private static bool TryGetIgnoreCase(Dictionary<string, object?> dict, string key, out object? value)
        {
            if (dict.TryGetValue(key, out value))
            {
                return true;
            }

            foreach (KeyValuePair<string, object?> kvp in dict)
            {
                if (string.Equals(kvp.Key, key, StringComparison.OrdinalIgnoreCase))
                {
                    value = kvp.Value;
                    return true;
                }
            }

            value = null;
            return false;
        }

        private static string RequireString(object? value, string fieldName)
        {
            if (value is string s && !string.IsNullOrWhiteSpace(s))
            {
                return s;
            }

            throw new ArgumentException($"Trường '{fieldName}' phải là một chuỗi ký tự hợp lệ.");
        }

        private static bool RequireBool(object? value, string fieldName)
        {
            if (value is bool b)
            {
                return b;
            }

            throw new ArgumentException($"Trường '{fieldName}' phải là kiểu boolean (true/false).");
        }

        private static int RequireIntInRange(object? value, string fieldName, int min, int max)
        {
            if (!(value is long longVal))
            {
                throw new ArgumentException($"Trường '{fieldName}' phải là một số nguyên hợp lệ.");
            }

            if (longVal < min || longVal > max)
            {
                throw new ArgumentException($"Giá trị của '{fieldName}' ({longVal}) nằm ngoài khoảng cho phép [{min}, {max}].");
            }

            return (int)longVal;
        }

        private static double RequireDouble(object? value, string fieldName)
        {
            if (value is double d) return d;
            if (value is long l) return l;
            throw new ArgumentException($"Trường '{fieldName}' phải là một giá trị số hợp lệ.");
        }

        private static bool TryParseEnumStrict<TEnum>(string raw, out TEnum value) where TEnum : struct, Enum
        {
            value = default;
            if (string.IsNullOrWhiteSpace(raw))
            {
                return false;
            }

            string trimmed = raw.Trim();
            if (char.IsDigit(trimmed[0]) || trimmed[0] == '-' || trimmed[0] == '+')
            {
                return false;
            }

            if (Enum.TryParse(trimmed, true, out TEnum parsed) && Enum.IsDefined(typeof(TEnum), parsed))
            {
                value = parsed;
                return true;
            }

            if (trimmed.IndexOf('_') >= 0)
            {
                string compact = trimmed.Replace("_", string.Empty);
                if (Enum.TryParse(compact, true, out parsed) && Enum.IsDefined(typeof(TEnum), parsed))
                {
                    value = parsed;
                    return true;
                }
            }

            return false;
        }

        private static object? ParseEnumDynamicStrict(Type enumType, string raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                return null;
            }

            string trimmed = raw.Trim();
            if (char.IsDigit(trimmed[0]) || trimmed[0] == '-' || trimmed[0] == '+')
            {
                return null;
            }

            try
            {
                object parsed = Enum.Parse(enumType, trimmed, true);
                if (Enum.IsDefined(enumType, parsed))
                {
                    return parsed;
                }
            }
            catch (ArgumentException)
            {
                // Fallback to underscore-stripped form below
            }

            if (trimmed.IndexOf('_') >= 0)
            {
                string compact = trimmed.Replace("_", string.Empty);
                try
                {
                    object parsed = Enum.Parse(enumType, compact, true);
                    if (Enum.IsDefined(enumType, parsed))
                    {
                        return parsed;
                    }
                }
                catch (ArgumentException)
                {
                    return null;
                }
            }

            return null;
        }

        private sealed class MiniJsonParser
        {
            private readonly string _src;
            private int _pos;

            private MiniJsonParser(string src)
            {
                _src = src;
                _pos = 0;
            }

            public static object? Parse(string json)
            {
                var parser = new MiniJsonParser(json);
                object? value = parser.ParseValue();
                parser.SkipWhitespace();
                if (parser._pos != parser._src.Length)
                {
                    throw new ArgumentException($"JSON chứa ký tự thừa không hợp lệ tại vị trí {parser._pos}.");
                }

                return value;
            }

            private object? ParseValue()
            {
                SkipWhitespace();
                if (_pos >= _src.Length)
                {
                    throw new ArgumentException("JSON kết thúc đột ngột khi đang đọc giá trị.");
                }

                char c = _src[_pos];
                switch (c)
                {
                    case '{': return ParseObject();
                    case '[': return ParseArray();
                    case '"': return ParseString();
                    case 't': return ParseLiteral("true", true);
                    case 'f': return ParseLiteral("false", false);
                    case 'n': return ParseLiteral("null", null);
                    default:
                        if (c == '-' || (c >= '0' && c <= '9'))
                        {
                            return ParseNumber();
                        }

                        throw new ArgumentException($"Ký tự JSON không hợp lệ '{c}' tại vị trí {_pos}.");
                }
            }

            private Dictionary<string, object?> ParseObject()
            {
                Expect('{');
                var dict = new Dictionary<string, object?>(StringComparer.Ordinal);
                SkipWhitespace();

                if (Peek() == '}')
                {
                    _pos++;
                    return dict;
                }

                while (true)
                {
                    SkipWhitespace();
                    if (Peek() != '"')
                    {
                        throw new ArgumentException($"Thiếu khóa chuỗi JSON tại vị trí {_pos}.");
                    }

                    string key = ParseString();
                    SkipWhitespace();
                    Expect(':');
                    object? val = ParseValue();
                    dict[key] = val;

                    SkipWhitespace();
                    char next = Peek();
                    if (next == ',')
                    {
                        _pos++;
                        continue;
                    }

                    if (next == '}')
                    {
                        _pos++;
                        return dict;
                    }

                    throw new ArgumentException($"Mong đợi ',' hoặc '}}' trong đối tượng JSON tại vị trí {_pos}.");
                }
            }

            private List<object?> ParseArray()
            {
                Expect('[');
                var list = new List<object?>();
                SkipWhitespace();

                if (Peek() == ']')
                {
                    _pos++;
                    return list;
                }

                while (true)
                {
                    list.Add(ParseValue());
                    SkipWhitespace();
                    char next = Peek();
                    if (next == ',')
                    {
                        _pos++;
                        continue;
                    }

                    if (next == ']')
                    {
                        _pos++;
                        return list;
                    }

                    throw new ArgumentException($"Mong đợi ',' hoặc ']' trong mảng JSON tại vị trí {_pos}.");
                }
            }

            private string ParseString()
            {
                Expect('"');
                var sb = new StringBuilder();

                while (_pos < _src.Length)
                {
                    char c = _src[_pos++];
                    if (c == '"')
                    {
                        return sb.ToString();
                    }

                    if (c == '\\')
                    {
                        if (_pos >= _src.Length)
                        {
                            throw new ArgumentException("Chuỗi JSON có ký tự thoát không hoàn chỉnh.");
                        }

                        char esc = _src[_pos++];
                        switch (esc)
                        {
                            case '"': sb.Append('"'); break;
                            case '\\': sb.Append('\\'); break;
                            case '/': sb.Append('/'); break;
                            case 'b': sb.Append('\b'); break;
                            case 'f': sb.Append('\f'); break;
                            case 'n': sb.Append('\n'); break;
                            case 'r': sb.Append('\r'); break;
                            case 't': sb.Append('\t'); break;
                            case 'u':
                                if (_pos + 4 > _src.Length)
                                {
                                    throw new ArgumentException("Mã unicode \\uXXXX trong JSON không đầy đủ.");
                                }

                                string hex = _src.Substring(_pos, 4);
                                if (!int.TryParse(hex, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out int codeUnit))
                                {
                                    throw new ArgumentException($"Mã unicode không hợp lệ '\\u{hex}' trong JSON.");
                                }

                                sb.Append((char)codeUnit);
                                _pos += 4;
                                break;
                            default:
                                throw new ArgumentException($"Ký tự thoát không hợp lệ '\\{esc}' trong chuỗi JSON.");
                        }
                    }
                    else if (c < 0x20)
                    {
                        throw new ArgumentException("Chuỗi JSON chứa ký tự điều khiển chưa được mã hóa.");
                    }
                    else
                    {
                        sb.Append(c);
                    }
                }

                throw new ArgumentException("Chuỗi JSON chưa được đóng bằng dấu ngoặc kép.");
            }

            private object ParseNumber()
            {
                int start = _pos;
                bool isFloat = false;

                if (_pos < _src.Length && _src[_pos] == '-')
                {
                    _pos++;
                }

                if (_pos >= _src.Length || !char.IsDigit(_src[_pos]))
                {
                    throw new ArgumentException($"Định dạng số JSON không hợp lệ tại vị trí {start}.");
                }

                if (_src[_pos] == '0')
                {
                    _pos++;
                }
                else
                {
                    while (_pos < _src.Length && char.IsDigit(_src[_pos]))
                    {
                        _pos++;
                    }
                }

                if (_pos < _src.Length && _src[_pos] == '.')
                {
                    isFloat = true;
                    _pos++;
                    if (_pos >= _src.Length || !char.IsDigit(_src[_pos]))
                    {
                        throw new ArgumentException($"Phần thập phân của số JSON không hợp lệ tại vị trí {start}.");
                    }

                    while (_pos < _src.Length && char.IsDigit(_src[_pos]))
                    {
                        _pos++;
                    }
                }

                if (_pos < _src.Length && (_src[_pos] == 'e' || _src[_pos] == 'E'))
                {
                    isFloat = true;
                    _pos++;
                    if (_pos < _src.Length && (_src[_pos] == '+' || _src[_pos] == '-'))
                    {
                        _pos++;
                    }

                    if (_pos >= _src.Length || !char.IsDigit(_src[_pos]))
                    {
                        throw new ArgumentException($"Phần mũ của số JSON không hợp lệ tại vị trí {start}.");
                    }

                    while (_pos < _src.Length && char.IsDigit(_src[_pos]))
                    {
                        _pos++;
                    }
                }

                string token = _src.Substring(start, _pos - start);
                if (!isFloat)
                {
                    if (long.TryParse(token, NumberStyles.Integer, CultureInfo.InvariantCulture, out long lVal))
                    {
                        return lVal;
                    }
                }

                if (double.TryParse(token, NumberStyles.Float, CultureInfo.InvariantCulture, out double dVal))
                {
                    return dVal;
                }

                throw new ArgumentException($"Không thể phân tích giá trị số JSON '{token}'.");
            }

            private object? ParseLiteral(string expected, object? result)
            {
                if (_pos + expected.Length <= _src.Length &&
                    string.Compare(_src, _pos, expected, 0, expected.Length, StringComparison.Ordinal) == 0)
                {
                    _pos += expected.Length;
                    return result;
                }

                throw new ArgumentException($"Từ khóa JSON không hợp lệ tại vị trí {_pos}.");
            }

            private void SkipWhitespace()
            {
                while (_pos < _src.Length)
                {
                    char c = _src[_pos];
                    if (c == ' ' || c == '\t' || c == '\r' || c == '\n')
                    {
                        _pos++;
                    }
                    else
                    {
                        break;
                    }
                }
            }

            private char Peek()
            {
                return _pos < _src.Length ? _src[_pos] : '\0';
            }

            private void Expect(char expected)
            {
                if (_pos >= _src.Length || _src[_pos] != expected)
                {
                    throw new ArgumentException($"Mong đợi ký tự '{expected}' trong JSON tại vị trí {_pos}.");
                }

                _pos++;
            }
        }
    }
}
