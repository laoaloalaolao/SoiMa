using System.Collections.Generic;

namespace MaSoi3D.Core
{
    public static class GameConstants
    {
        public const int MinPlayers = 5;
        public const int MaxPlayers = 20;

        public const float RoleRevealSec = 8f;
        public const float MorningAnnouncementSec = 6f;
        public const float VoteResultSec = 6f;
        public const float HunterShotSec = 15f;
        public const float AlphaWolfSec = 15f;
        public const int DeadRoleFakeDelayMinSec = 4;
        public const int DeadRoleFakeDelayMaxSec = 7;

        public static readonly RoleId[] AllRoleIds =
        {
            RoleId.Villager,
            RoleId.Bodyguard,
            RoleId.Hunter,
            RoleId.Witch,
            RoleId.Elder,
            RoleId.Silencer,
            RoleId.Seer,
            RoleId.Cupid,
            RoleId.Cursed,
            RoleId.Werewolf,
            RoleId.WolfCub,
            RoleId.WolfSeer,
            RoleId.AlphaWolf,
            RoleId.Tanner,
            RoleId.SerialKiller
        };

        public static readonly HashSet<GamePhase> NightPhases = new HashSet<GamePhase>
        {
            GamePhase.NightCupid,
            GamePhase.NightBodyguard,
            GamePhase.NightSilencer,
            GamePhase.NightWerewolf,
            GamePhase.NightAlphaWolf,
            GamePhase.NightWitch,
            GamePhase.NightSerialKiller,
            GamePhase.NightSeer
        };

        public static readonly string[] ShirtColors =
        {
            "#e11d48", "#ea580c", "#d97706", "#16a34a", "#0d9488",
            "#2563eb", "#4f46e5", "#9333ea", "#db2777", "#475569"
        };

        public static readonly string[] HatColors =
        {
            "#1e293b", "#b91c1c", "#1d4ed8", "#15803d",
            "#7e22ce", "#b45309", "#f59e0b", "#e2e8f0"
        };

        public static readonly string[] BotNames =
        {
            "Bác Ba Phi", "Chị Dậu", "Cậu Vàng", "Lão Hạc",
            "Thị Nở", "Chí Phèo", "Cô Tấm", "Thạch Sanh",
            "Cuội Trăng", "Sơn Tinh", "Thủy Tinh", "Trạng Quỳnh",
            "Mỵ Châu", "Trọng Thủy", "Thánh Gióng", "Lý Thông",
            "Bờm Quạt Mo", "Ông Bụt", "Cô Cám", "Chú Cuội"
        };

        public static bool IsNightPhase(GamePhase phase) => NightPhases.Contains(phase);

        public static Dictionary<RoleId, int> CreateEmptyRoleCounts()
        {
            var dict = new Dictionary<RoleId, int>(AllRoleIds.Length);
            foreach (var id in AllRoleIds)
            {
                dict[id] = 0;
            }
            return dict;
        }

        public static Dictionary<RoleId, RolePinState> CreateDefaultRolePins()
        {
            var dict = new Dictionary<RoleId, RolePinState>(AllRoleIds.Length);
            foreach (var id in AllRoleIds)
            {
                dict[id] = RolePinState.Pool;
            }
            return dict;
        }

        public static RuleModifiers CreateDefaultRuleModifiers() => new RuleModifiers
        {
            BodyguardCanSelfProtect = true,
            WitchCanSelfSaveNight1 = true,
            WitchCanUseBothPotionsSameNight = false,
            SerialKillerImmuneToWolf = true,
            HideExactRoleList = false
        };

        public static RoomSettings CreateDefaultSettings()
        {
            var counts = CreateEmptyRoleCounts();
            counts[RoleId.Werewolf] = 1;
            counts[RoleId.Seer] = 1;
            counts[RoleId.Bodyguard] = 1;
            counts[RoleId.Villager] = 2;

            return new RoomSettings
            {
                SetupMode = SetupMode.Auto,
                AutoStyle = AutoStyle.Basic,
                RoleCounts = counts,
                RolePins = CreateDefaultRolePins(),
                Rules = CreateDefaultRuleModifiers(),
                DiscussionTimeSec = 90,
                NightActionTimeSec = 25,
                VotingTimeSec = 45,
                RevealRoleOnDeath = true
            };
        }
    }
}
