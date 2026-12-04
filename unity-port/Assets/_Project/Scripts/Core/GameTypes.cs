using System;
using System.Collections.Generic;

namespace MaSoi3D.Core
{
    public enum RoleId
    {
        Villager,
        Bodyguard,
        Hunter,
        Witch,
        Elder,
        Silencer,
        Seer,
        Cupid,
        Cursed,
        Werewolf,
        WolfCub,
        WolfSeer,
        AlphaWolf,
        Tanner,
        SerialKiller
    }

    public enum Faction
    {
        Villager,
        Werewolf,
        Neutral,
        Lovers
    }

    public enum GamePhase
    {
        Lobby,
        RoleReveal,
        NightCupid,
        NightBodyguard,
        NightSilencer,
        NightWerewolf,
        NightAlphaWolf,
        NightWitch,
        NightSerialKiller,
        NightSeer,
        HunterShot,
        MorningAnnouncement,
        DayDiscussion,
        DayVoting,
        VoteResult,
        GameOver
    }

    public enum SetupMode
    {
        Auto,
        Hybrid,
        Manual
    }

    public enum AutoStyle
    {
        Basic,
        Tactical,
        Chaos
    }

    public enum PresetId
    {
        Basic6,
        Advanced9,
        Chaos12
    }

    public enum RolePinState
    {
        Pool,
        Pin,
        Ban
    }

    public enum BalanceStatus
    {
        WolfFavored,
        Balanced,
        VillagerFavored
    }

    public enum DeathCause
    {
        WolfBite,
        WitchPoison,
        SerialKiller,
        DayLynch,
        HunterShot,
        Heartbreak
    }

    public enum HatStyle
    {
        None,
        Beanie,
        Witch,
        Straw,
        Crown,
        Bandana
    }

    public enum VoiceChannelKind
    {
        None,
        MainChannel,
        WolfChannel,
        GhostChannel
    }

    [Serializable]
    public class PlayerAppearance
    {
        public string ShirtColor = "#e11d48";
        public HatStyle HatStyle = HatStyle.None;
        public string HatColor = "#1e293b";

        public PlayerAppearance Clone() => new PlayerAppearance
        {
            ShirtColor = ShirtColor,
            HatStyle = HatStyle,
            HatColor = HatColor
        };
    }

    [Serializable]
    public class RuleModifiers
    {
        public bool BodyguardCanSelfProtect = true;
        public bool WitchCanSelfSaveNight1 = true;
        public bool WitchCanUseBothPotionsSameNight = false;
        public bool SerialKillerImmuneToWolf = true;
        public bool HideExactRoleList = false;

        public RuleModifiers Clone() => new RuleModifiers
        {
            BodyguardCanSelfProtect = BodyguardCanSelfProtect,
            WitchCanSelfSaveNight1 = WitchCanSelfSaveNight1,
            WitchCanUseBothPotionsSameNight = WitchCanUseBothPotionsSameNight,
            SerialKillerImmuneToWolf = SerialKillerImmuneToWolf,
            HideExactRoleList = HideExactRoleList
        };
    }

    [Serializable]
    public class RoomSettings
    {
        public SetupMode SetupMode = SetupMode.Auto;
        public AutoStyle AutoStyle = AutoStyle.Basic;
        public Dictionary<RoleId, int> RoleCounts = new Dictionary<RoleId, int>();
        public Dictionary<RoleId, RolePinState> RolePins = new Dictionary<RoleId, RolePinState>();
        public RuleModifiers Rules = new RuleModifiers();
        public int DiscussionTimeSec = 90;
        public int NightActionTimeSec = 25;
        public int VotingTimeSec = 45;
        public bool RevealRoleOnDeath = true;

        public RoomSettings Clone() => new RoomSettings
        {
            SetupMode = SetupMode,
            AutoStyle = AutoStyle,
            RoleCounts = new Dictionary<RoleId, int>(RoleCounts),
            RolePins = new Dictionary<RoleId, RolePinState>(RolePins),
            Rules = Rules.Clone(),
            DiscussionTimeSec = DiscussionTimeSec,
            NightActionTimeSec = NightActionTimeSec,
            VotingTimeSec = VotingTimeSec,
            RevealRoleOnDeath = RevealRoleOnDeath
        };
    }

    [Serializable]
    public class FactionCounts
    {
        public int Villager;
        public int Werewolf;
        public int Neutral;
    }

    [Serializable]
    public class SetupEvaluation
    {
        public int TotalSlots;
        public int TargetPlayers;
        public int TotalWeight;
        public BalanceStatus BalanceStatus;
        public FactionCounts FactionCounts = new FactionCounts();
        public List<string> Warnings = new List<string>();
        public bool IsValidToStart;
    }

    [Serializable]
    public class DeathEvent
    {
        public string PlayerId = string.Empty;
        public DeathCause Cause;
        public string? SourceId;

        public DeathEvent() { }

        public DeathEvent(string playerId, DeathCause cause, string? sourceId = null)
        {
            PlayerId = playerId;
            Cause = cause;
            SourceId = sourceId;
        }
    }

    [Serializable]
    public class HunterShotEffect
    {
        public string HunterId = string.Empty;
        public string TargetId = string.Empty;
        public long TriggeredAtUnixMs;
    }

    [Serializable]
    public class SeerResult
    {
        public int DayNumber;
        public string TargetId = string.Empty;
        public string TargetName = string.Empty;
        public bool IsWerewolf;
    }

    [Serializable]
    public class WolfSeerResult
    {
        public int DayNumber;
        public string TargetId = string.Empty;
        public string TargetName = string.Empty;
        public RoleId Role;
        public string RoleName = string.Empty;
    }

    [Serializable]
    public class MorningAnnouncement
    {
        public List<string> KilledIds = new List<string>();
        public List<string> KilledNames = new List<string>();
        public string Message = string.Empty;
    }

    [Serializable]
    public class VoteResult
    {
        public string? LynchedId;
        public string? LynchedName;
        public RoleId? LynchedRole;
        public bool IsTie;
        public Dictionary<string, int> Tally = new Dictionary<string, int>();
        public int SkipVotes;
        public string Message = string.Empty;
    }

    [Serializable]
    public class WinnerInfo
    {
        public Faction Faction;
        public string Reason = string.Empty;
        public List<string> WinnerIds = new List<string>();
    }

    [Serializable]
    public class WitchPotions
    {
        public bool HasHeal = true;
        public bool HasPoison = true;

        public WitchPotions Clone() => new WitchPotions
        {
            HasHeal = HasHeal,
            HasPoison = HasPoison
        };
    }

    [Serializable]
    public class PlayerState
    {
        public string Id = string.Empty;
        public ulong ClientId;
        public string Name = string.Empty;
        public int SeatIndex;
        public bool IsHost;
        public bool IsBot;
        public bool IsAlive = true;
        public bool IsConnected = true;
        public PlayerAppearance Appearance = new PlayerAppearance();
        public RoleId? Role;
        public bool TurnedWerewolf;
        public int ElderLives = 2;
        public bool HasAlphaCurse = true;
        public string? LastProtectedId;
        public string? LastSilencedId;
        public WitchPotions WitchPotions = new WitchPotions();
        public List<SeerResult> SeerHistory = new List<SeerResult>();
        public List<WolfSeerResult> WolfSeerHistory = new List<WolfSeerResult>();
        public List<string> PrivateNotices = new List<string>();
    }

    [Serializable]
    public class NightState
    {
        public bool CupidSubmitted;
        public string? BodyguardTargetId;
        public bool BodyguardSubmitted;
        public string? SilencerTargetId;
        public bool SilencerSubmitted;
        public Dictionary<string, List<string>> WolfVotes = new Dictionary<string, List<string>>();
        public List<string> BittenPlayerIds = new List<string>();
        public string? WolfSeerTargetId;
        public bool WolfSeerSubmitted;
        public bool AlphaCurseUsedTonight;
        public string? AlphaCurseTargetId;
        public bool AlphaSubmitted;
        public string? WitchSavedTargetId;
        public string? WitchPoisonTargetId;
        public bool WitchSubmitted;
        public string? SerialKillerTargetId;
        public bool SerialKillerSubmitted;
        public bool SeerSubmitted;
        public List<string> PendingTurnedNoticeIds = new List<string>();
    }

    [Serializable]
    public class PendingHunterContext
    {
        public string HunterId = string.Empty;
        public bool ResumeToMorning;
        public List<DeathEvent> AccumulatedDeaths = new List<DeathEvent>();
    }

    [Serializable]
    public class RoomState
    {
        public string RoomCode = string.Empty;
        public string HostId = string.Empty;
        public GamePhase Phase = GamePhase.Lobby;
        public int DayNumber;
        public float PhaseRemainingSec;
        public float PhaseDurationSec;
        public RoomSettings Settings = new RoomSettings();
        public List<PlayerState> Players = new List<PlayerState>();
        public string[]? Lovers;
        public string? SilencedPlayerId;
        public int? WolfDoubleBiteNight;
        public int? VillagerPowersDisabledFromNight;
        public string? TannerWinnerId;
        public PendingHunterContext? PendingHunter;
        public HunterShotEffect? ActiveHunterShotEffect;
        public MorningAnnouncement? MorningAnnouncement;
        public VoteResult? VoteResult;
        public HashSet<string> SkipDiscussionVotes = new HashSet<string>();
        public Dictionary<string, string> DayVotes = new Dictionary<string, string>();
        public NightState? NightState;
        public WinnerInfo? Winner;
        public string? LastDeckSignature;
    }

    [Serializable]
    public class NightPrompt
    {
        public bool Active;
        public RoleId Role;
        public bool Submitted;
        public int MaxTargets = 1;
        public Dictionary<string, List<string>> WolfVotes = new Dictionary<string, List<string>>();
        public bool WolfSeerSubmitted;
        public string? BittenPlayerId;
        public List<string> BittenPlayerIds = new List<string>();
        public string? AlphaTargetId;
        public List<string> DisabledTargetIds = new List<string>();
        public bool CanSelfSave;
        public bool CanUseBothPotions;
    }

    [Serializable]
    public class PrivatePlayerState
    {
        public string PlayerId = string.Empty;
        public RoleId? Role;
        public Faction? EffectiveFaction;
        public bool TurnedWerewolf;
        public int ElderLives;
        public bool HasAlphaCurse;
        public List<string> WerewolfTeammateIds = new List<string>();
        public string? LoverId;
        public string? LoverName;
        public bool LoversMixedFaction;
        public bool IsSilenced;
        public bool VillagerPowersDisabled;
        public string? LastProtectedId;
        public string? LastSilencedId;
        public WitchPotions WitchPotions = new WitchPotions();
        public List<SeerResult> SeerHistory = new List<SeerResult>();
        public List<WolfSeerResult> WolfSeerHistory = new List<WolfSeerResult>();
        public NightPrompt? NightPrompt;
        public bool CanHunterShoot;
        public List<string> PrivateNotices = new List<string>();
    }

    [Serializable]
    public class VoiceRoutingDirective
    {
        public string PlayerId = string.Empty;
        public VoiceChannelKind TransmitChannel = VoiceChannelKind.None;
        public List<VoiceChannelKind> ListenChannels = new List<VoiceChannelKind>();
        public bool ForceMuted;
        public string Reason = string.Empty;
    }
}
