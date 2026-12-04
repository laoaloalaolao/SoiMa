using System;
using System.Collections.Generic;
using System.Linq;

namespace MaSoi3D.Core
{
    public class NightActionPayload
    {
        public string? TargetId { get; set; }
        public List<string>? TargetIds { get; set; }
        public bool Save { get; set; }
        public string? SaveTargetId { get; set; }
        public string? PoisonTargetId { get; set; }
        public bool Curse { get; set; }
    }

    public class RoleActionContext
    {
        public RoomState Room { get; }
        public NightState NightState { get; }
        public RuleModifiers Rules { get; }
        public Action<PlayerState, SeerResult>? OnSeerResult { get; }
        public Action<PlayerState, WolfSeerResult>? OnWolfSeerResult { get; }

        public RoleActionContext(
            RoomState room,
            NightState nightState,
            RuleModifiers rules,
            Action<PlayerState, SeerResult>? onSeerResult = null,
            Action<PlayerState, WolfSeerResult>? onWolfSeerResult = null)
        {
            Room = room;
            NightState = nightState;
            Rules = rules;
            OnSeerResult = onSeerResult;
            OnWolfSeerResult = onWolfSeerResult;
        }
    }

    public class DeathHookContext
    {
        public RoomState Room { get; }
        public RuleModifiers Rules { get; }
        public DeathResolutionQueue Queue { get; }

        public DeathHookContext(RoomState room, RuleModifiers rules, DeathResolutionQueue queue)
        {
            Room = room;
            Rules = rules;
            Queue = queue;
        }
    }

    public class DayStartContext
    {
        public RoomState Room { get; }
        public NightState? NightState { get; }
        public RuleModifiers Rules { get; }

        public DayStartContext(RoomState room, NightState? nightState, RuleModifiers rules)
        {
            Room = room;
            NightState = nightState;
            Rules = rules;
        }
    }

    public class WinCheckContext
    {
        public RoomState Room { get; }
        public List<PlayerState> LivingPlayers { get; }

        public WinCheckContext(RoomState room, List<PlayerState> livingPlayers)
        {
            Room = room;
            LivingPlayers = livingPlayers;
        }
    }

    public abstract class RoleDefinition
    {
        public abstract RoleId Id { get; }
        public abstract string DisplayName { get; }
        public abstract Faction Faction { get; }
        public abstract int Weight { get; }
        public virtual int? NightPriority => null;
        public virtual GamePhase? NightPhase => null;
        public virtual bool OnlyFirstNight => false;
        public virtual int MaxCount => 1;
        public virtual int? MinRecommendedPlayers => null;
        public virtual bool IsWolfPack => false;

        public virtual object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload) => null;
        public virtual void OnDeath(DeathHookContext ctx, PlayerState player, DeathEvent deathEvent) { }
        public virtual void OnDayStart(DayStartContext ctx, PlayerState player) { }
        public virtual WinnerInfo? CheckWinCondition(WinCheckContext ctx) => null;
    }

    public static class RoleRegistry
    {
        private static readonly HashSet<DeathCause> ElderPowerLossCauses = new HashSet<DeathCause>
        {
            DeathCause.DayLynch,
            DeathCause.WitchPoison,
            DeathCause.HunterShot
        };

        private static readonly Dictionary<RoleId, RoleDefinition> _definitions = new Dictionary<RoleId, RoleDefinition>
        {
            [RoleId.Villager] = new VillagerRole(),
            [RoleId.Bodyguard] = new BodyguardRole(),
            [RoleId.Hunter] = new HunterRole(),
            [RoleId.Witch] = new WitchRole(),
            [RoleId.Elder] = new ElderRole(),
            [RoleId.Silencer] = new SilencerRole(),
            [RoleId.Seer] = new SeerRole(),
            [RoleId.Cupid] = new CupidRole(),
            [RoleId.Cursed] = new CursedRole(),
            [RoleId.Werewolf] = new WerewolfRole(),
            [RoleId.WolfCub] = new WolfCubRole(),
            [RoleId.WolfSeer] = new WolfSeerRole(),
            [RoleId.AlphaWolf] = new AlphaWolfRole(),
            [RoleId.Tanner] = new TannerRole(),
            [RoleId.SerialKiller] = new SerialKillerRole()
        };

        public static IReadOnlyDictionary<RoleId, RoleDefinition> Definitions => _definitions;

        public static RoleDefinition GetDefinition(RoleId roleId) => _definitions[roleId];

        public static bool IsWolfPackMember(PlayerState player)
        {
            if (!player.Role.HasValue) return false;
            return _definitions[player.Role.Value].IsWolfPack || player.TurnedWerewolf;
        }

        public static Faction GetEffectiveFaction(PlayerState player)
        {
            if (IsWolfPackMember(player)) return Faction.Werewolf;
            return player.Role.HasValue ? _definitions[player.Role.Value].Faction : Faction.Villager;
        }

        public static bool AreVillagerPowersDisabled(RoomState room)
        {
            return room.VillagerPowersDisabledFromNight.HasValue &&
                   room.DayNumber >= room.VillagerPowersDisabledFromNight.Value;
        }

        public static bool IsMixedFactionLovers(RoomState room)
        {
            if (room.Lovers == null || room.Lovers.Length != 2) return false;
            var p1 = room.Players.FirstOrDefault(p => p.Id == room.Lovers[0]);
            var p2 = room.Players.FirstOrDefault(p => p.Id == room.Lovers[1]);
            if (p1 == null || p2 == null) return false;

            var f1 = GetEffectiveFaction(p1);
            var f2 = GetEffectiveFaction(p2);
            return (f1 == Faction.Werewolf && f2 != Faction.Werewolf) ||
                   (f2 == Faction.Werewolf && f1 != Faction.Werewolf);
        }

        public static List<GamePhase> GetOrderedNightPhases(int dayNumber)
        {
            var candidates = _definitions.Values
                .Where(d => d.NightPriority.HasValue && d.NightPhase.HasValue && (!d.OnlyFirstNight || dayNumber == 1))
                .OrderBy(d => d.NightPriority!.Value)
                .ToList();

            var phases = new List<GamePhase>();
            var seen = new HashSet<GamePhase>();

            foreach (var def in candidates)
            {
                var phase = def.NightPhase!.Value;
                if (!seen.Add(phase)) continue;
                phases.Add(phase);
                if (phase == GamePhase.NightWerewolf && seen.Add(GamePhase.NightAlphaWolf))
                {
                    phases.Add(GamePhase.NightAlphaWolf);
                }
            }

            return phases;
        }

        public static WinnerInfo? EvaluateWinCondition(RoomState room)
        {
            var living = room.Players.Where(p => p.IsAlive).ToList();
            var winCtx = new WinCheckContext(room, living);

            // 1. Tanner
            var tannerWin = _definitions[RoleId.Tanner].CheckWinCondition(winCtx);
            if (tannerWin != null) return tannerWin;

            // 2. Mixed-Faction Lovers
            if (living.Count == 2 &&
                room.Lovers != null &&
                room.Lovers.Length == 2 &&
                room.Lovers.All(id => living.Any(p => p.Id == id)) &&
                IsMixedFactionLovers(room))
            {
                return new WinnerInfo
                {
                    Faction = Faction.Lovers,
                    Reason = "Cặp Đôi khác phe đã vượt qua mọi thử thách và là 2 người sống sót cuối cùng!",
                    WinnerIds = new List<string>(room.Lovers)
                };
            }

            // 3. Serial Killer
            var skWin = _definitions[RoleId.SerialKiller].CheckWinCondition(winCtx);
            if (skWin != null) return skWin;

            // 4. Werewolves
            int livingWolves = living.Count(IsWolfPackMember);
            int livingSk = living.Count(p => p.Role == RoleId.SerialKiller);
            int livingNonWolves = living.Count - livingWolves;

            if (livingWolves > 0 && ((livingWolves >= livingNonWolves && livingSk == 0) || livingNonWolves == 0))
            {
                return new WinnerInfo
                {
                    Faction = Faction.Werewolf,
                    Reason = "Bầy Ma Sói đã áp đảo hoàn toàn ngôi làng!",
                    WinnerIds = room.Players.Where(IsWolfPackMember).Select(p => p.Id).ToList()
                };
            }

            // 5. Villagers
            if (livingWolves == 0 && livingSk == 0)
            {
                return new WinnerInfo
                {
                    Faction = Faction.Villager,
                    Reason = "Tất cả thế lực hắc ám đã bị tiêu diệt! Dân Làng chiến thắng!",
                    WinnerIds = room.Players.Where(p => GetEffectiveFaction(p) == Faction.Villager).Select(p => p.Id).ToList()
                };
            }

            return null;
        }

        /// <summary>
        /// Computes server-authoritative Vivox voice channel routing for a player based on game phase, role, life & silencer state.
        /// </summary>
        public static VoiceRoutingDirective ComputeVoiceRouting(RoomState room, PlayerState player)
        {
            if (room.Phase == GamePhase.Lobby || room.Phase == GamePhase.GameOver)
            {
                return new VoiceRoutingDirective
                {
                    PlayerId = player.Id,
                    TransmitChannel = VoiceChannelKind.MainChannel,
                    ListenChannels = new List<VoiceChannelKind> { VoiceChannelKind.MainChannel },
                    ForceMuted = false,
                    Reason = "Phòng chờ / Kết thúc: Nói chuyện tự do trên MainChannel."
                };
            }

            if (!player.IsAlive)
            {
                return new VoiceRoutingDirective
                {
                    PlayerId = player.Id,
                    TransmitChannel = VoiceChannelKind.GhostChannel,
                    ListenChannels = new List<VoiceChannelKind> { VoiceChannelKind.GhostChannel, VoiceChannelKind.MainChannel },
                    ForceMuted = false,
                    Reason = "Hồn Ma: Nói trong GhostChannel, nghe được cả GhostChannel và MainChannel."
                };
            }

            if (GameConstants.IsNightPhase(room.Phase))
            {
                if (IsWolfPackMember(player))
                {
                    return new VoiceRoutingDirective
                    {
                        PlayerId = player.Id,
                        TransmitChannel = VoiceChannelKind.WolfChannel,
                        ListenChannels = new List<VoiceChannelKind> { VoiceChannelKind.WolfChannel },
                        ForceMuted = false,
                        Reason = "Ban Đêm — Bầy Sói: Giao tiếp riêng trong WolfChannel."
                    };
                }

                return new VoiceRoutingDirective
                {
                    PlayerId = player.Id,
                    TransmitChannel = VoiceChannelKind.None,
                    ListenChannels = new List<VoiceChannelKind>(),
                    ForceMuted = true,
                    Reason = "Ban Đêm: Tắt mic và chặn nghe kênh Sói."
                };
            }

            bool isSilenced = !string.IsNullOrEmpty(room.SilencedPlayerId) && room.SilencedPlayerId == player.Id;
            return new VoiceRoutingDirective
            {
                PlayerId = player.Id,
                TransmitChannel = isSilenced ? VoiceChannelKind.None : VoiceChannelKind.MainChannel,
                ListenChannels = new List<VoiceChannelKind> { VoiceChannelKind.MainChannel },
                ForceMuted = isSilenced,
                Reason = isSilenced
                    ? "Bị Pháp Sư Câm yểm bùa: Khóa mic cưỡng bức (vẫn nghe MainChannel)."
                    : "Ban Ngày: Nghe và nói chung trên MainChannel."
            };
        }

        private static PlayerState? FindLiving(RoomState room, string? playerId)
        {
            if (string.IsNullOrEmpty(playerId)) return null;
            return room.Players.FirstOrDefault(p => p.Id == playerId && p.IsAlive);
        }

        // ==================== 15 CONCRETE ROLE STRATEGIES ====================

        private sealed class VillagerRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Villager;
            public override string DisplayName => "Dân Làng";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 1;
            public override int MaxCount => int.MaxValue;
        }

        private sealed class BodyguardRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Bodyguard;
            public override string DisplayName => "Bảo Vệ";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 3;
            public override int? NightPriority => 20;
            public override GamePhase? NightPhase => GamePhase.NightBodyguard;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                var target = FindLiving(ctx.Room, payload.TargetId);
                if (target == null) throw new InvalidOperationException("Mục tiêu bảo vệ không hợp lệ hoặc đã chết.");
                if (!ctx.Rules.BodyguardCanSelfProtect && target.Id == player.Id)
                    throw new InvalidOperationException("Luật phòng không cho phép Bảo Vệ tự bảo vệ bản thân.");
                if (player.LastProtectedId == target.Id)
                    throw new InvalidOperationException("Không thể bảo vệ cùng một người trong 2 đêm liên tiếp.");

                ctx.NightState.BodyguardTargetId = target.Id;
                ctx.NightState.BodyguardSubmitted = true;
                player.LastProtectedId = target.Id;
                return null;
            }
        }

        private sealed class HunterRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Hunter;
            public override string DisplayName => "Thợ Săn";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 3;

            public override void OnDeath(DeathHookContext ctx, PlayerState player, DeathEvent deathEvent)
            {
                if (AreVillagerPowersDisabled(ctx.Room)) return;
                if (ctx.Room.Players.Any(p => p.IsAlive && p.Id != player.Id))
                {
                    ctx.Queue.PauseForHunter(player.Id);
                }
            }
        }

        private sealed class WitchRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Witch;
            public override string DisplayName => "Phù Thủy";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 4;
            public override int? NightPriority => 50;
            public override GamePhase? NightPhase => GamePhase.NightWitch;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                string? effectiveSaveId = payload.Save
                    ? (!string.IsNullOrEmpty(payload.SaveTargetId)
                        ? payload.SaveTargetId
                        : (ctx.NightState.BittenPlayerIds.Count > 0 ? ctx.NightState.BittenPlayerIds[0] : null))
                    : null;
                string? poisonId = string.IsNullOrEmpty(payload.PoisonTargetId) ? null : payload.PoisonTargetId;

                if (!string.IsNullOrEmpty(effectiveSaveId))
                {
                    if (!player.WitchPotions.HasHeal)
                        throw new InvalidOperationException("Phù Thủy đã hết bình thuốc cứu.");
                    if (!ctx.NightState.BittenPlayerIds.Contains(effectiveSaveId))
                        throw new InvalidOperationException("Mục tiêu cứu không nằm trong danh sách bị Sói cắn đêm nay.");
                    if (effectiveSaveId == player.Id && ctx.Room.DayNumber == 1 && !ctx.Rules.WitchCanSelfSaveNight1)
                        throw new InvalidOperationException("Luật phòng không cho phép Phù Thủy tự cứu mình vào Đêm 1.");
                }

                if (!string.IsNullOrEmpty(poisonId))
                {
                    if (!player.WitchPotions.HasPoison)
                        throw new InvalidOperationException("Phù Thủy đã hết bình thuốc độc.");
                    if (FindLiving(ctx.Room, poisonId) == null)
                        throw new InvalidOperationException("Mục tiêu đầu độc không hợp lệ hoặc đã chết.");
                }

                if (!string.IsNullOrEmpty(effectiveSaveId) && !string.IsNullOrEmpty(poisonId) && !ctx.Rules.WitchCanUseBothPotionsSameNight)
                    throw new InvalidOperationException("Luật phòng không cho phép Phù Thủy dùng cả 2 bình trong cùng 1 đêm.");

                if (!string.IsNullOrEmpty(effectiveSaveId))
                {
                    ctx.NightState.WitchSavedTargetId = effectiveSaveId;
                    player.WitchPotions.HasHeal = false;
                }
                else
                {
                    ctx.NightState.WitchSavedTargetId = null;
                }

                if (!string.IsNullOrEmpty(poisonId))
                {
                    ctx.NightState.WitchPoisonTargetId = poisonId;
                    player.WitchPotions.HasPoison = false;
                }
                else
                {
                    ctx.NightState.WitchPoisonTargetId = null;
                }

                ctx.NightState.WitchSubmitted = true;
                return null;
            }
        }

        private sealed class ElderRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Elder;
            public override string DisplayName => "Già Làng";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 4;
            public override int? MinRecommendedPlayers => 8;

            public override void OnDeath(DeathHookContext ctx, PlayerState player, DeathEvent deathEvent)
            {
                if (ElderPowerLossCauses.Contains(deathEvent.Cause))
                {
                    ctx.Room.VillagerPowersDisabledFromNight = ctx.Room.DayNumber + 1;
                }
            }
        }

        private sealed class SilencerRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Silencer;
            public override string DisplayName => "Pháp Sư Câm";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 2;
            public override int? NightPriority => 30;
            public override GamePhase? NightPhase => GamePhase.NightSilencer;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                var target = FindLiving(ctx.Room, payload.TargetId);
                if (target == null) throw new InvalidOperationException("Mục tiêu bị câm không hợp lệ hoặc đã chết.");
                if (target.Id == player.LastSilencedId)
                    throw new InvalidOperationException("Không thể làm câm cùng một người trong 2 đêm liên tiếp.");

                ctx.NightState.SilencerTargetId = target.Id;
                ctx.NightState.SilencerSubmitted = true;
                player.LastSilencedId = target.Id;
                return null;
            }

            public override void OnDayStart(DayStartContext ctx, PlayerState player)
            {
                var target = FindLiving(ctx.Room, ctx.NightState?.SilencerTargetId);
                if (target != null)
                {
                    ctx.Room.SilencedPlayerId = target.Id;
                }
            }
        }

        private sealed class SeerRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Seer;
            public override string DisplayName => "Tiên Tri";
            public override Faction Faction => Faction.Villager;
            public override int Weight => 7;
            public override int? NightPriority => 70;
            public override GamePhase? NightPhase => GamePhase.NightSeer;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                var target = FindLiving(ctx.Room, payload.TargetId);
                if (target == null || target.Id == player.Id)
                    throw new InvalidOperationException("Mục tiêu soi của Tiên Tri không hợp lệ.");

                var result = new SeerResult
                {
                    DayNumber = ctx.Room.DayNumber,
                    TargetId = target.Id,
                    TargetName = target.Name,
                    IsWerewolf = IsWolfPackMember(target)
                };
                player.SeerHistory.Add(result);
                ctx.NightState.SeerSubmitted = true;
                ctx.OnSeerResult?.Invoke(player, result);
                return result;
            }
        }

        private sealed class CupidRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Cupid;
            public override string DisplayName => "Cupid";
            public override Faction Faction => Faction.Villager;
            public override int Weight => -1;
            public override int? NightPriority => 10;
            public override GamePhase? NightPhase => GamePhase.NightCupid;
            public override bool OnlyFirstNight => true;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                var ids = payload.TargetIds;
                if (ids == null || ids.Count != 2 || ids[0] == ids[1])
                    throw new InvalidOperationException("Cupid phải chọn đúng 2 người chơi khác nhau để ghép đôi.");

                var lover1 = FindLiving(ctx.Room, ids[0]);
                var lover2 = FindLiving(ctx.Room, ids[1]);
                if (lover1 == null || lover2 == null)
                    throw new InvalidOperationException("Người chơi được chọn ghép đôi không hợp lệ hoặc đã chết.");

                ctx.Room.Lovers = new[] { lover1.Id, lover2.Id };
                ctx.NightState.CupidSubmitted = true;
                lover1.PrivateNotices.Add($"Cupid đã se duyên bạn với {lover2.Name}. Nếu một người chết, người kia cũng sẽ chết theo!");
                lover2.PrivateNotices.Add($"Cupid đã se duyên bạn với {lover1.Name}. Nếu một người chết, người kia cũng sẽ chết theo!");
                return null;
            }
        }

        private sealed class CursedRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Cursed;
            public override string DisplayName => "Bán Sói";
            public override Faction Faction => Faction.Villager;
            public override int Weight => -3;
        }

        private sealed class WerewolfRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Werewolf;
            public override string DisplayName => "Ma Sói";
            public override Faction Faction => Faction.Werewolf;
            public override int Weight => -6;
            public override int? NightPriority => 40;
            public override GamePhase? NightPhase => GamePhase.NightWerewolf;
            public override int MaxCount => int.MaxValue;
            public override bool IsWolfPack => true;
        }

        private sealed class WolfCubRole : RoleDefinition
        {
            public override RoleId Id => RoleId.WolfCub;
            public override string DisplayName => "Sói Con";
            public override Faction Faction => Faction.Werewolf;
            public override int Weight => -8;
            public override int? NightPriority => 40;
            public override GamePhase? NightPhase => GamePhase.NightWerewolf;
            public override bool IsWolfPack => true;

            public override void OnDeath(DeathHookContext ctx, PlayerState player, DeathEvent deathEvent)
            {
                ctx.Room.WolfDoubleBiteNight = ctx.Room.DayNumber + 1;
            }
        }

        private sealed class WolfSeerRole : RoleDefinition
        {
            public override RoleId Id => RoleId.WolfSeer;
            public override string DisplayName => "Sói Tiên Tri";
            public override Faction Faction => Faction.Werewolf;
            public override int Weight => -9;
            public override int? NightPriority => 40;
            public override GamePhase? NightPhase => GamePhase.NightWerewolf;
            public override int? MinRecommendedPlayers => 9;
            public override bool IsWolfPack => true;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                var target = FindLiving(ctx.Room, payload.TargetId);
                if (target == null || target.Id == player.Id)
                    throw new InvalidOperationException("Mục tiêu soi của Sói Tiên Tri không hợp lệ.");
                if (!target.Role.HasValue)
                    throw new InvalidOperationException("Mục tiêu chưa được phân vai.");

                var result = new WolfSeerResult
                {
                    DayNumber = ctx.Room.DayNumber,
                    TargetId = target.Id,
                    TargetName = target.Name,
                    Role = target.Role.Value,
                    RoleName = _definitions[target.Role.Value].DisplayName
                };
                player.WolfSeerHistory.Add(result);
                ctx.NightState.WolfSeerTargetId = target.Id;
                ctx.NightState.WolfSeerSubmitted = true;
                ctx.OnWolfSeerResult?.Invoke(player, result);
                return result;
            }
        }

        private sealed class AlphaWolfRole : RoleDefinition
        {
            public override RoleId Id => RoleId.AlphaWolf;
            public override string DisplayName => "Sói Nguyền";
            public override Faction Faction => Faction.Werewolf;
            public override int Weight => -9;
            public override int? NightPriority => 40;
            public override GamePhase? NightPhase => GamePhase.NightWerewolf;
            public override int? MinRecommendedPlayers => 9;
            public override bool IsWolfPack => true;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                if (!payload.Curse)
                {
                    ctx.NightState.AlphaSubmitted = true;
                    return null;
                }
                if (!player.HasAlphaCurse)
                    throw new InvalidOperationException("Sói Nguyền đã sử dụng hết quyền nguyền rủa.");

                string? targetId = payload.TargetId;
                if (string.IsNullOrEmpty(targetId) || !ctx.NightState.BittenPlayerIds.Contains(targetId))
                    throw new InvalidOperationException("Chỉ có thể nguyền người vừa bị bầy Sói cắn đêm nay.");

                var target = FindLiving(ctx.Room, targetId);
                if (target == null)
                    throw new InvalidOperationException("Mục tiêu nguyền rủa không hợp lệ hoặc đã chết.");

                player.HasAlphaCurse = false;
                ctx.NightState.AlphaCurseUsedTonight = true;
                ctx.NightState.AlphaCurseTargetId = target.Id;
                ctx.NightState.AlphaSubmitted = true;
                ctx.NightState.BittenPlayerIds.RemoveAll(id => id == target.Id);
                target.TurnedWerewolf = true;
                if (!ctx.NightState.PendingTurnedNoticeIds.Contains(target.Id))
                {
                    ctx.NightState.PendingTurnedNoticeIds.Add(target.Id);
                }
                return null;
            }
        }

        private sealed class TannerRole : RoleDefinition
        {
            public override RoleId Id => RoleId.Tanner;
            public override string DisplayName => "Thằng Ngố";
            public override Faction Faction => Faction.Neutral;
            public override int Weight => -1;

            public override void OnDeath(DeathHookContext ctx, PlayerState player, DeathEvent deathEvent)
            {
                if (deathEvent.Cause == DeathCause.DayLynch)
                {
                    ctx.Room.TannerWinnerId = player.Id;
                }
            }

            public override WinnerInfo? CheckWinCondition(WinCheckContext ctx)
            {
                if (!string.IsNullOrEmpty(ctx.Room.TannerWinnerId))
                {
                    return new WinnerInfo
                    {
                        Faction = Faction.Neutral,
                        Reason = "Thằng Ngố đã bị treo cổ và giành chiến thắng tuyệt đối!",
                        WinnerIds = new List<string> { ctx.Room.TannerWinnerId }
                    };
                }
                return null;
            }
        }

        private sealed class SerialKillerRole : RoleDefinition
        {
            public override RoleId Id => RoleId.SerialKiller;
            public override string DisplayName => "Sát Nhân";
            public override Faction Faction => Faction.Neutral;
            public override int Weight => -4;
            public override int? NightPriority => 60;
            public override GamePhase? NightPhase => GamePhase.NightSerialKiller;
            public override int? MinRecommendedPlayers => 10;

            public override object? OnNightAction(RoleActionContext ctx, PlayerState player, NightActionPayload payload)
            {
                var target = FindLiving(ctx.Room, payload.TargetId);
                if (target == null || target.Id == player.Id)
                    throw new InvalidOperationException("Mục tiêu của Sát Nhân không hợp lệ.");

                ctx.NightState.SerialKillerTargetId = target.Id;
                ctx.NightState.SerialKillerSubmitted = true;
                return null;
            }

            public override WinnerInfo? CheckWinCondition(WinCheckContext ctx)
            {
                if (ctx.LivingPlayers.Count == 1 && ctx.LivingPlayers[0].Role == RoleId.SerialKiller)
                {
                    return new WinnerInfo
                    {
                        Faction = Faction.Neutral,
                        Reason = "Sát Nhân Hàng Loạt là kẻ sống sót cuối cùng!",
                        WinnerIds = new List<string> { ctx.LivingPlayers[0].Id }
                    };
                }
                return null;
            }
        }
    }
}
