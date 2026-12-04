using System;
using System.Collections.Generic;
using System.Linq;

namespace MaSoi3D.Core
{
    public class GameStateMachine
    {
        private readonly DeathResolutionQueue _deathQueue = new DeathResolutionQueue();
        private readonly Random _rng = new Random();
        private Action? _pendingPhaseTimeoutAction;

        public RoomState Room { get; }
        public bool FastTestMode { get; set; }

        public event Action<RoomState>? OnRoomStateChanged;
        public event Action<PlayerState, PrivatePlayerState>? OnPrivateStateChanged;
        public event Action<PlayerState, SeerResult>? OnSeerResult;
        public event Action<PlayerState, WolfSeerResult>? OnWolfSeerResult;
        public event Action<HunterShotEffect>? OnHunterShotEffect;
        public event Action<string>? OnSystemMessage;
        public event Action<List<VoiceRoutingDirective>>? OnVoiceRoutingUpdated;

        public GameStateMachine(
            string roomCode,
            string hostId,
            string hostName,
            ulong hostClientId = 0,
            PlayerAppearance? appearance = null,
            bool fastTestMode = false)
        {
            FastTestMode = fastTestMode;
            Room = new RoomState
            {
                RoomCode = roomCode.Trim().ToUpperInvariant(),
                HostId = hostId,
                Phase = GamePhase.Lobby,
                Settings = GameConstants.CreateDefaultSettings()
            };

            var host = CreatePlayer(hostId, hostClientId, hostName, isHost: true, isBot: false, seatIndex: 0, appearance);
            Room.Players.Add(host);
            RebalanceIfAuto(avoidPrevious: false);
        }

        private static PlayerState CreatePlayer(
            string id,
            ulong clientId,
            string name,
            bool isHost,
            bool isBot,
            int seatIndex,
            PlayerAppearance? appearance)
        {
            string cleanName = string.IsNullOrWhiteSpace(name) ? "Người chơi" : name.Trim();
            if (cleanName.Length > 18) cleanName = cleanName.Substring(0, 18);

            return new PlayerState
            {
                Id = id,
                ClientId = clientId,
                Name = cleanName,
                SeatIndex = seatIndex,
                IsHost = isHost,
                IsBot = isBot,
                IsAlive = true,
                IsConnected = true,
                Appearance = appearance?.Clone() ?? new PlayerAppearance(),
                ElderLives = 2,
                HasAlphaCurse = true,
                WitchPotions = new WitchPotions { HasHeal = true, HasPoison = true }
            };
        }

        private int GetLowestFreeSeatIndex()
        {
            var used = new HashSet<int>(Room.Players.Select(p => p.SeatIndex));
            for (int i = 0; i < GameConstants.MaxPlayers; i++)
            {
                if (!used.Contains(i)) return i;
            }
            return Room.Players.Count;
        }

        private void RequireHostInLobby(string hostId)
        {
            if (Room.HostId != hostId)
                throw new InvalidOperationException("Chỉ chủ phòng mới có quyền thực hiện thao tác này.");
            if (Room.Phase != GamePhase.Lobby)
                throw new InvalidOperationException("Chỉ có thể thực hiện thao tác này khi ở phòng chờ.");
        }

        private void RebalanceIfAuto(bool avoidPrevious)
        {
            if (Room.Phase != GamePhase.Lobby || Room.Settings.SetupMode != SetupMode.Auto) return;
            int targetN = Math.Max(GameConstants.MinPlayers, Math.Min(GameConstants.MaxPlayers, Room.Players.Count));
            var result = RoleBalancer.BalanceRoles(new BalanceOptions
            {
                PlayerCount = targetN,
                Mode = SetupMode.Auto,
                Style = Room.Settings.AutoStyle,
                PreviousSignature = avoidPrevious ? Room.LastDeckSignature : null
            });
            Room.Settings.RoleCounts = result.RoleCounts;
            Room.LastDeckSignature = result.Signature;
        }

        // ==================== LOBBY OPERATIONS ====================

        public PlayerState AddPlayer(string playerId, string name, ulong clientId = 0, PlayerAppearance? appearance = null)
        {
            if (Room.Phase != GamePhase.Lobby)
                throw new InvalidOperationException("Phòng đang trong trận đấu, không thể tham gia.");
            if (Room.Players.Count >= GameConstants.MaxPlayers)
                throw new InvalidOperationException("Phòng đã đầy.");
            if (Room.Players.Any(p => p.Id == playerId))
                throw new InvalidOperationException("Người chơi đã ở trong phòng này.");

            var player = CreatePlayer(playerId, clientId, name, isHost: false, isBot: false, seatIndex: GetLowestFreeSeatIndex(), appearance);
            Room.Players.Add(player);
            RebalanceIfAuto(avoidPrevious: false);
            BroadcastState();
            return player;
        }

        public bool RemovePlayer(string playerId)
        {
            var player = Room.Players.FirstOrDefault(p => p.Id == playerId);
            if (player == null) return false;

            if (Room.Phase == GamePhase.Lobby)
            {
                Room.Players.Remove(player);
                RebalanceIfAuto(avoidPrevious: false);
            }
            else
            {
                player.IsConnected = false;
            }

            if (Room.HostId == playerId)
            {
                var nextHost = Room.Players.FirstOrDefault(p => !p.IsBot && p.IsConnected);
                if (nextHost != null)
                {
                    Room.HostId = nextHost.Id;
                    foreach (var p in Room.Players) p.IsHost = p.Id == Room.HostId;
                }
            }

            BroadcastState();
            return true;
        }

        public PlayerState AddBot(string hostId)
        {
            RequireHostInLobby(hostId);
            if (Room.Players.Count >= GameConstants.MaxPlayers)
                throw new InvalidOperationException("Phòng đã đầy.");

            var usedNames = new HashSet<string>(Room.Players.Select(p => p.Name), StringComparer.OrdinalIgnoreCase);
            var available = GameConstants.BotNames.Where(n => !usedNames.Contains(n)).ToList();
            string botName = available.Count > 0 ? available[_rng.Next(available.Count)] : $"Bot #{Room.Players.Count + 1}";

            var appearance = new PlayerAppearance
            {
                ShirtColor = GameConstants.ShirtColors[_rng.Next(GameConstants.ShirtColors.Length)],
                HatStyle = (HatStyle)_rng.Next(Enum.GetValues(typeof(HatStyle)).Length),
                HatColor = GameConstants.HatColors[_rng.Next(GameConstants.HatColors.Length)]
            };

            string botId = $"bot_{Guid.NewGuid():N}".Substring(0, 12);
            var bot = CreatePlayer(botId, 0, botName, isHost: false, isBot: true, seatIndex: GetLowestFreeSeatIndex(), appearance);
            Room.Players.Add(bot);
            RebalanceIfAuto(avoidPrevious: false);
            BroadcastState();
            return bot;
        }

        public bool RemoveBot(string hostId, string botId)
        {
            RequireHostInLobby(hostId);
            var bot = Room.Players.FirstOrDefault(p => p.Id == botId && p.IsBot);
            if (bot == null) return false;
            Room.Players.Remove(bot);
            RebalanceIfAuto(avoidPrevious: false);
            BroadcastState();
            return true;
        }

        public void UpdateAppearance(string playerId, PlayerAppearance appearance)
        {
            var player = Room.Players.FirstOrDefault(p => p.Id == playerId);
            if (player == null) throw new InvalidOperationException("Không tìm thấy người chơi.");
            player.Appearance = appearance.Clone();
            BroadcastState();
        }

        public void UpdateSettings(string hostId, RoomSettings newSettings)
        {
            RequireHostInLobby(hostId);
            Room.Settings = newSettings.Clone();
            if (Room.Settings.SetupMode == SetupMode.Auto)
            {
                RebalanceIfAuto(avoidPrevious: false);
            }
            BroadcastState();
        }

        public void ApplyPreset(string hostId, PresetId presetId)
        {
            RequireHostInLobby(hostId);
            int targetN = Math.Max(GameConstants.MinPlayers, Room.Players.Count);
            var preset = RoleBalancer.GetPresetConfig(presetId, targetN);
            Room.Settings.SetupMode = SetupMode.Auto;
            Room.Settings.AutoStyle = preset.AutoStyle;
            Room.Settings.RoleCounts = preset.RoleCounts;
            Room.LastDeckSignature = RoleBalancer.GetDeckSignature(preset.RoleCounts);
            BroadcastState();
        }

        public void RerollRoles(string hostId)
        {
            RequireHostInLobby(hostId);
            int targetN = Math.Max(GameConstants.MinPlayers, Room.Players.Count);
            var result = RoleBalancer.BalanceRoles(new BalanceOptions
            {
                PlayerCount = targetN,
                Mode = Room.Settings.SetupMode == SetupMode.Hybrid ? SetupMode.Hybrid : SetupMode.Auto,
                Style = Room.Settings.AutoStyle,
                RolePins = Room.Settings.SetupMode == SetupMode.Hybrid ? Room.Settings.RolePins : null,
                PreviousSignature = Room.LastDeckSignature
            });
            Room.Settings.RoleCounts = result.RoleCounts;
            Room.LastDeckSignature = result.Signature;
            BroadcastState();
        }

        public void AutoFillHybrid(string hostId)
        {
            RequireHostInLobby(hostId);
            int targetN = Math.Max(GameConstants.MinPlayers, Room.Players.Count);
            Room.Settings.SetupMode = SetupMode.Hybrid;
            var result = RoleBalancer.BalanceRoles(new BalanceOptions
            {
                PlayerCount = targetN,
                Mode = SetupMode.Hybrid,
                Style = Room.Settings.AutoStyle,
                RolePins = Room.Settings.RolePins
            });
            Room.Settings.RoleCounts = result.RoleCounts;
            Room.LastDeckSignature = result.Signature;
            BroadcastState();
        }

        public void ImportConfig(string hostId, string rawConfig)
        {
            RequireHostInLobby(hostId);
            var imported = RoleBalancer.ImportSetupConfig(rawConfig);
            Room.Settings = imported;
            BroadcastState();
        }

        // ==================== MATCH LIFECYCLE ====================

        public void StartGame(string hostId)
        {
            RequireHostInLobby(hostId);
            int n = Room.Players.Count;
            if (n < GameConstants.MinPlayers || n > GameConstants.MaxPlayers)
                throw new InvalidOperationException($"Số lượng người chơi phải từ {GameConstants.MinPlayers} đến {GameConstants.MaxPlayers} người.");

            if (Room.Settings.SetupMode == SetupMode.Auto)
            {
                var balanced = RoleBalancer.BalanceRoles(new BalanceOptions
                {
                    PlayerCount = n,
                    Mode = SetupMode.Auto,
                    Style = Room.Settings.AutoStyle
                });
                Room.Settings.RoleCounts = balanced.RoleCounts;
                Room.LastDeckSignature = balanced.Signature;
            }

            var eval = RoleBalancer.EvaluateSetup(Room.Settings.RoleCounts, n);
            if (!eval.IsValidToStart)
                throw new InvalidOperationException(eval.Warnings.FirstOrDefault() ?? "Cấu hình vai trò không hợp lệ.");

            var pool = new List<RoleId>(n);
            foreach (var roleId in GameConstants.AllRoleIds)
            {
                int count = Room.Settings.RoleCounts.TryGetValue(roleId, out int c) ? c : 0;
                for (int i = 0; i < count; i++) pool.Add(roleId);
            }
            Shuffle(pool);

            _deathQueue.Clear();
            for (int i = 0; i < Room.Players.Count; i++)
            {
                var p = Room.Players[i];
                p.Role = pool[i];
                p.IsAlive = true;
                p.TurnedWerewolf = false;
                p.ElderLives = 2;
                p.HasAlphaCurse = true;
                p.LastProtectedId = null;
                p.LastSilencedId = null;
                p.WitchPotions = new WitchPotions { HasHeal = true, HasPoison = true };
                p.SeerHistory.Clear();
                p.WolfSeerHistory.Clear();
                p.PrivateNotices.Clear();
            }

            Room.DayNumber = 1;
            Room.Lovers = null;
            Room.SilencedPlayerId = null;
            Room.WolfDoubleBiteNight = null;
            Room.VillagerPowersDisabledFromNight = null;
            Room.TannerWinnerId = null;
            Room.PendingHunter = null;
            Room.ActiveHunterShotEffect = null;
            Room.Winner = null;
            Room.MorningAnnouncement = null;
            Room.VoteResult = null;
            Room.NightState = new NightState();
            Room.DayVotes.Clear();
            Room.SkipDiscussionVotes.Clear();

            SetPhase(GamePhase.RoleReveal, GameConstants.RoleRevealSec, StartNight);
            EmitSystem("Trò chơi bắt đầu! Hãy xem vai trò bí mật của bạn.");
            BroadcastState();
        }

        public void Tick(float deltaSeconds)
        {
            if (deltaSeconds <= 0f || _pendingPhaseTimeoutAction == null) return;
            Room.PhaseRemainingSec -= deltaSeconds;
            if (Room.PhaseRemainingSec <= 0f)
            {
                ForceAdvanceCurrentPhase();
            }
        }

        public void ForceAdvanceCurrentPhase()
        {
            var action = _pendingPhaseTimeoutAction;
            _pendingPhaseTimeoutAction = null;
            Room.PhaseRemainingSec = 0f;
            action?.Invoke();
        }

        private void SetPhase(GamePhase phase, float durationSec, Action? onTimeout)
        {
            Room.Phase = phase;
            Room.PhaseDurationSec = durationSec;
            Room.PhaseRemainingSec = durationSec;
            _pendingPhaseTimeoutAction = onTimeout;
        }

        // ==================== NIGHT FLOW ====================

        public void StartNight()
        {
            Room.SilencedPlayerId = null;
            Room.ActiveHunterShotEffect = null;
            Room.NightState = new NightState();
            Room.DayVotes.Clear();
            Room.SkipDiscussionVotes.Clear();

            var ordered = RoleRegistry.GetOrderedNightPhases(Room.DayNumber);
            EnterNightPhase(ordered, 0);
        }

        private void AdvanceNightFrom(GamePhase currentPhase)
        {
            var ordered = RoleRegistry.GetOrderedNightPhases(Room.DayNumber);
            int idx = ordered.IndexOf(currentPhase);
            if (idx < 0 || idx + 1 >= ordered.Count)
            {
                ResolveNight();
                return;
            }
            EnterNightPhase(ordered, idx + 1);
        }

        private void EnterNightPhase(List<GamePhase> ordered, int index)
        {
            if (index >= ordered.Count)
            {
                ResolveNight();
                return;
            }

            var phase = ordered[index];
            var ns = EnsureNightState();
            bool villagerDisabled = RoleRegistry.AreVillagerPowersDisabled(Room);

            if (phase == GamePhase.NightAlphaWolf)
            {
                ns.BittenPlayerIds = ComputeWolfTargets();
                var activeAlpha = Room.Players.FirstOrDefault(p => p.IsAlive && p.Role == RoleId.AlphaWolf && p.HasAlphaCurse);
                if (activeAlpha == null || ns.BittenPlayerIds.Count == 0)
                {
                    EnterNightPhase(ordered, index + 1);
                    return;
                }
                SetPhase(GamePhase.NightAlphaWolf, GameConstants.AlphaWolfSec, () => EnterNightPhase(ordered, index + 1));
                EmitSystem("Sói Nguyền thức dậy cân nhắc lời nguyền bóng tối...");
                BroadcastState();
                return;
            }

            if (phase == GamePhase.NightWitch && ns.BittenPlayerIds.Count == 0)
            {
                ns.BittenPlayerIds = ComputeWolfTargets();
            }

            bool HasRoleInGame(RoleId r) => Room.Players.Any(p => p.Role == r);
            List<PlayerState> LivingByRole(RoleId r) => Room.Players.Where(p => p.IsAlive && p.Role == r).ToList();

            switch (phase)
            {
                case GamePhase.NightCupid:
                    if (!HasRoleInGame(RoleId.Cupid)) { EnterNightPhase(ordered, index + 1); return; }
                    RunNightStage(phase, LivingByRole(RoleId.Cupid).Count > 0, "Đêm đầu tiên... Cupid hãy thức dậy và se duyên cho 2 người chơi.", () => EnterNightPhase(ordered, index + 1));
                    return;

                case GamePhase.NightBodyguard:
                    if (!HasRoleInGame(RoleId.Bodyguard)) { EnterNightPhase(ordered, index + 1); return; }
                    var bgs = LivingByRole(RoleId.Bodyguard);
                    RunNightStage(phase, bgs.Count > 0 && !villagerDisabled, $"Đêm thứ {Room.DayNumber} buông xuống... Bảo Vệ hãy thức dậy.", () =>
                    {
                        if (!ns.BodyguardSubmitted) foreach (var p in bgs) p.LastProtectedId = null;
                        EnterNightPhase(ordered, index + 1);
                    });
                    return;

                case GamePhase.NightSilencer:
                    if (!HasRoleInGame(RoleId.Silencer)) { EnterNightPhase(ordered, index + 1); return; }
                    var silencers = LivingByRole(RoleId.Silencer);
                    RunNightStage(phase, silencers.Count > 0 && !villagerDisabled, "Pháp Sư Câm hãy thức dậy và chọn người bị khóa miệng vào ngày mai.", () =>
                    {
                        if (!ns.SilencerSubmitted) foreach (var p in silencers) p.LastSilencedId = null;
                        EnterNightPhase(ordered, index + 1);
                    });
                    return;

                case GamePhase.NightWerewolf:
                    var wolves = GetLivingWolves();
                    string wolfMsg = Room.WolfDoubleBiteNight == Room.DayNumber
                        ? "Bầy Ma Sói phẫn nộ (Sói Con đã ngã xuống) — đêm nay được chọn cắn 2 người!"
                        : "Ma Sói hãy thức dậy và chọn con mồi cho đêm nay.";
                    RunNightStage(phase, wolves.Count > 0, wolfMsg, () => EnterNightPhase(ordered, index + 1));
                    return;

                case GamePhase.NightWitch:
                    if (!HasRoleInGame(RoleId.Witch)) { EnterNightPhase(ordered, index + 1); return; }
                    RunNightStage(phase, LivingByRole(RoleId.Witch).Count > 0 && !villagerDisabled, "Phù Thủy hãy thức dậy và quyết định dùng bình thuốc của mình.", () => EnterNightPhase(ordered, index + 1));
                    return;

                case GamePhase.NightSerialKiller:
                    if (!HasRoleInGame(RoleId.SerialKiller)) { EnterNightPhase(ordered, index + 1); return; }
                    RunNightStage(phase, LivingByRole(RoleId.SerialKiller).Count > 0, "Sát Nhân Hàng Loạt thức dậy tìm kiếm mục tiêu trong bóng tối...", () => EnterNightPhase(ordered, index + 1));
                    return;

                case GamePhase.NightSeer:
                    if (!HasRoleInGame(RoleId.Seer)) { EnterNightPhase(ordered, index + 1); return; }
                    RunNightStage(phase, LivingByRole(RoleId.Seer).Count > 0 && !villagerDisabled, "Tiên Tri hãy thức dậy và soi danh tính một người chơi.", () => EnterNightPhase(ordered, index + 1));
                    return;

                default:
                    EnterNightPhase(ordered, index + 1);
                    return;
            }
        }

        private void RunNightStage(GamePhase phase, bool hasActiveRole, string message, Action onDone)
        {
            EmitSystem(message);
            float dur = hasActiveRole
                ? Math.Max(10f, Room.Settings.NightActionTimeSec)
                : (FastTestMode ? 1f : _rng.Next(GameConstants.DeadRoleFakeDelayMinSec, GameConstants.DeadRoleFakeDelayMaxSec + 1));
            SetPhase(phase, dur, onDone);
            BroadcastState();
        }

        public List<string> ComputeWolfTargets()
        {
            var ns = EnsureNightState();
            int maxTargets = Room.WolfDoubleBiteNight == Room.DayNumber ? 2 : 1;
            var counts = new Dictionary<string, int>();

            foreach (var kv in ns.WolfVotes)
            {
                var wolf = Room.Players.FirstOrDefault(p => p.Id == kv.Key && p.IsAlive && RoleRegistry.IsWolfPackMember(p));
                if (wolf == null) continue;
                foreach (var tid in kv.Value.Take(maxTargets))
                {
                    var target = Room.Players.FirstOrDefault(p => p.Id == tid && p.IsAlive && !RoleRegistry.IsWolfPackMember(p));
                    if (target == null) continue;
                    counts[tid] = counts.TryGetValue(tid, out int c) ? c + 1 : 1;
                }
            }

            return counts.OrderByDescending(kv => kv.Value).Take(maxTargets).Select(kv => kv.Key).ToList();
        }

        // ==================== NIGHT & DAY ACTION HANDLERS ====================

        private RoleActionContext BuildActionContext() => new RoleActionContext(
            Room,
            EnsureNightState(),
            Room.Settings.Rules,
            (p, res) => OnSeerResult?.Invoke(p, res),
            (p, res) => OnWolfSeerResult?.Invoke(p, res));

        public void HandleCupidLink(string playerId, List<string> targetIds)
        {
            if (Room.Phase != GamePhase.NightCupid) throw new InvalidOperationException("Hiện không phải lượt của Cupid.");
            var player = RequireLivingPlayer(playerId, RoleId.Cupid);
            var ns = EnsureNightState();
            if (ns.CupidSubmitted) throw new InvalidOperationException("Cupid đã ghép đôi rồi.");

            RoleRegistry.GetDefinition(RoleId.Cupid).OnNightAction(BuildActionContext(), player, new NightActionPayload { TargetIds = targetIds });
            BroadcastState();
            if (FastTestMode) AdvanceNightFrom(GamePhase.NightCupid);
        }

        public void HandleBodyguardProtect(string playerId, string targetId)
        {
            if (Room.Phase != GamePhase.NightBodyguard) throw new InvalidOperationException("Hiện không phải lượt hành động của Bảo Vệ.");
            if (RoleRegistry.AreVillagerPowersDisabled(Room)) throw new InvalidOperationException("Chức năng phe Dân đã bị vô hiệu hóa.");
            var player = RequireLivingPlayer(playerId, RoleId.Bodyguard);
            var ns = EnsureNightState();
            if (ns.BodyguardSubmitted) throw new InvalidOperationException("Bạn đã chọn người bảo vệ đêm nay rồi.");

            RoleRegistry.GetDefinition(RoleId.Bodyguard).OnNightAction(BuildActionContext(), player, new NightActionPayload { TargetId = targetId });
            BroadcastState();
            if (FastTestMode) AdvanceNightFrom(GamePhase.NightBodyguard);
        }

        public void HandleSilencerMute(string playerId, string targetId)
        {
            if (Room.Phase != GamePhase.NightSilencer) throw new InvalidOperationException("Hiện không phải lượt của Pháp Sư Câm.");
            if (RoleRegistry.AreVillagerPowersDisabled(Room)) throw new InvalidOperationException("Chức năng phe Dân đã bị vô hiệu hóa.");
            var player = RequireLivingPlayer(playerId, RoleId.Silencer);
            var ns = EnsureNightState();
            if (ns.SilencerSubmitted) throw new InvalidOperationException("Bạn đã chọn người bị câm đêm nay rồi.");

            RoleRegistry.GetDefinition(RoleId.Silencer).OnNightAction(BuildActionContext(), player, new NightActionPayload { TargetId = targetId });
            BroadcastState();
            if (FastTestMode) AdvanceNightFrom(GamePhase.NightSilencer);
        }

        public void HandleWerewolfVote(string playerId, string targetId) =>
            HandleWerewolfVote(playerId, new List<string> { targetId });

        public void HandleWerewolfVote(string playerId, List<string> targetIds)
        {
            if (Room.Phase != GamePhase.NightWerewolf) throw new InvalidOperationException("Hiện không phải lượt săn mồi của Ma Sói.");
            var player = Room.Players.FirstOrDefault(p => p.Id == playerId && p.IsAlive && RoleRegistry.IsWolfPackMember(p));
            if (player == null) throw new InvalidOperationException("Bạn không có quyền bỏ phiếu cắn người.");

            int maxTargets = Room.WolfDoubleBiteNight == Room.DayNumber ? 2 : 1;
            var unique = targetIds.Where(id => !string.IsNullOrEmpty(id)).Distinct().Take(maxTargets).ToList();
            if (unique.Count == 0) throw new InvalidOperationException("Vui lòng chọn mục tiêu hợp lệ.");

            foreach (var tid in unique)
            {
                var target = Room.Players.FirstOrDefault(p => p.Id == tid && p.IsAlive && !RoleRegistry.IsWolfPackMember(p));
                if (target == null) throw new InvalidOperationException("Mục tiêu không hợp lệ.");
            }

            var ns = EnsureNightState();
            ns.WolfVotes[playerId] = unique;
            BroadcastState();
            CheckWerewolfPhaseCompletion();
        }

        public void HandleWolfSeerInspect(string playerId, string targetId)
        {
            if (Room.Phase != GamePhase.NightWerewolf) throw new InvalidOperationException("Sói Tiên Tri chỉ soi trong lượt Ma Sói.");
            var player = RequireLivingPlayer(playerId, RoleId.WolfSeer);
            var ns = EnsureNightState();
            if (ns.WolfSeerSubmitted) throw new InvalidOperationException("Sói Tiên Tri đã soi đêm nay rồi.");

            RoleRegistry.GetDefinition(RoleId.WolfSeer).OnNightAction(BuildActionContext(), player, new NightActionPayload { TargetId = targetId });
            BroadcastState();
            CheckWerewolfPhaseCompletion();
        }

        private void CheckWerewolfPhaseCompletion()
        {
            var ns = EnsureNightState();
            var livingWolves = GetLivingWolves();
            bool allVoted = livingWolves.Count > 0 && livingWolves.All(w => ns.WolfVotes.ContainsKey(w.Id));
            bool wolfSeerDone = !Room.Players.Any(p => p.IsAlive && p.Role == RoleId.WolfSeer) || ns.WolfSeerSubmitted;

            if (allVoted && wolfSeerDone && FastTestMode)
            {
                AdvanceNightFrom(GamePhase.NightWerewolf);
            }
        }

        public void HandleAlphaWolfCurse(string playerId, bool curse, string? targetId = null)
        {
            if (Room.Phase != GamePhase.NightAlphaWolf) throw new InvalidOperationException("Hiện không phải lượt của Sói Nguyền.");
            var player = RequireLivingPlayer(playerId, RoleId.AlphaWolf);
            var ns = EnsureNightState();
            if (ns.AlphaSubmitted) throw new InvalidOperationException("Sói Nguyền đã quyết định đêm nay rồi.");

            string? chosen = targetId ?? (ns.BittenPlayerIds.Count > 0 ? ns.BittenPlayerIds[0] : null);
            if (curse && !string.IsNullOrEmpty(chosen) && chosen == ns.BodyguardTargetId)
            {
                player.HasAlphaCurse = false;
                ns.AlphaSubmitted = true;
            }
            else
            {
                RoleRegistry.GetDefinition(RoleId.AlphaWolf).OnNightAction(BuildActionContext(), player, new NightActionPayload
                {
                    Curse = curse,
                    TargetId = chosen
                });
            }

            BroadcastState();
            if (FastTestMode) AdvanceNightFrom(GamePhase.NightAlphaWolf);
        }

        public void HandleWitchAction(string playerId, bool save, string? saveTargetId = null, string? poisonTargetId = null)
        {
            if (Room.Phase != GamePhase.NightWitch) throw new InvalidOperationException("Hiện không phải lượt của Phù Thủy.");
            if (RoleRegistry.AreVillagerPowersDisabled(Room)) throw new InvalidOperationException("Chức năng phe Dân đã bị vô hiệu hóa.");
            var player = RequireLivingPlayer(playerId, RoleId.Witch);
            var ns = EnsureNightState();
            if (ns.WitchSubmitted) throw new InvalidOperationException("Phù Thủy đã hoàn thành lượt đêm nay rồi.");

            RoleRegistry.GetDefinition(RoleId.Witch).OnNightAction(BuildActionContext(), player, new NightActionPayload
            {
                Save = save,
                SaveTargetId = saveTargetId,
                PoisonTargetId = poisonTargetId
            });

            BroadcastState();
            if (FastTestMode) AdvanceNightFrom(GamePhase.NightWitch);
        }

        public void HandleSerialKillerKill(string playerId, string targetId)
        {
            if (Room.Phase != GamePhase.NightSerialKiller) throw new InvalidOperationException("Hiện không phải lượt của Sát Nhân.");
            var player = RequireLivingPlayer(playerId, RoleId.SerialKiller);
            var ns = EnsureNightState();
            if (ns.SerialKillerSubmitted) throw new InvalidOperationException("Sát Nhân đã chọn mục tiêu đêm nay rồi.");

            RoleRegistry.GetDefinition(RoleId.SerialKiller).OnNightAction(BuildActionContext(), player, new NightActionPayload { TargetId = targetId });
            BroadcastState();
            if (FastTestMode) AdvanceNightFrom(GamePhase.NightSerialKiller);
        }

        public void HandleSeerInspect(string playerId, string targetId)
        {
            if (Room.Phase != GamePhase.NightSeer) throw new InvalidOperationException("Hiện không phải lượt của Tiên Tri.");
            if (RoleRegistry.AreVillagerPowersDisabled(Room)) throw new InvalidOperationException("Chức năng phe Dân đã bị vô hiệu hóa.");
            var player = RequireLivingPlayer(playerId, RoleId.Seer);
            var ns = EnsureNightState();
            if (ns.SeerSubmitted) throw new InvalidOperationException("Tiên Tri đã soi đêm nay rồi.");

            RoleRegistry.GetDefinition(RoleId.Seer).OnNightAction(BuildActionContext(), player, new NightActionPayload { TargetId = targetId });
            BroadcastState();
            if (FastTestMode) ResolveNight();
        }

        public void ResolveNight()
        {
            var ns = EnsureNightState();
            var bittenIds = ns.BittenPlayerIds.Count > 0 ? ns.BittenPlayerIds : ComputeWolfTargets();
            var initialDeaths = new List<DeathEvent>();

            foreach (var bittenId in bittenIds)
            {
                if (bittenId == ns.BodyguardTargetId || bittenId == ns.WitchSavedTargetId) continue;
                var victim = Room.Players.FirstOrDefault(p => p.Id == bittenId && p.IsAlive);
                if (victim == null) continue;

                if (victim.Role == RoleId.SerialKiller && Room.Settings.Rules.SerialKillerImmuneToWolf) continue;
                if (victim.Role == RoleId.Elder && victim.ElderLives > 1)
                {
                    victim.ElderLives -= 1;
                    continue;
                }
                if (victim.Role == RoleId.Cursed && !victim.TurnedWerewolf)
                {
                    victim.TurnedWerewolf = true;
                    victim.PrivateNotices.Add("Bạn đã bị Ma Sói cắn nhưng không chết — bạn đã thức tỉnh và gia nhập phe Ma Sói từ đêm tới!");
                    continue;
                }

                initialDeaths.Add(new DeathEvent(bittenId, DeathCause.WolfBite));
            }

            if (!string.IsNullOrEmpty(ns.WitchPoisonTargetId))
                initialDeaths.Add(new DeathEvent(ns.WitchPoisonTargetId, DeathCause.WitchPoison));
            if (!string.IsNullOrEmpty(ns.SerialKillerTargetId))
                initialDeaths.Add(new DeathEvent(ns.SerialKillerTargetId, DeathCause.SerialKiller));

            foreach (var turnedId in ns.PendingTurnedNoticeIds)
            {
                var p = Room.Players.FirstOrDefault(pl => pl.Id == turnedId);
                p?.PrivateNotices.Add("Bạn đã bị Sói Nguyền biến thành Ma Sói! Từ đêm sau bạn sẽ hành động cùng bầy Sói.");
            }

            foreach (var p in Room.Players)
            {
                if (p.IsAlive && p.Role.HasValue)
                {
                    RoleRegistry.GetDefinition(p.Role.Value).OnDayStart(new DayStartContext(Room, ns, Room.Settings.Rules), p);
                }
            }

            DrainDeathQueue(resumeToMorning: true, initialDeaths);
        }

        private void DrainDeathQueue(bool resumeToMorning, List<DeathEvent>? newEvents = null)
        {
            if (newEvents != null && newEvents.Count > 0)
            {
                _deathQueue.EnqueueMany(newEvents);
            }

            var accumulated = Room.PendingHunter != null
                ? new List<DeathEvent>(Room.PendingHunter.AccumulatedDeaths)
                : new List<DeathEvent>();

            var drainResult = _deathQueue.Drain(Room);
            accumulated.AddRange(drainResult.ProcessedDeaths);

            if (drainResult.Status == DeathDrainStatus.PausedForHunter && !string.IsNullOrEmpty(drainResult.HunterId))
            {
                Room.PendingHunter = new PendingHunterContext
                {
                    HunterId = drainResult.HunterId,
                    ResumeToMorning = resumeToMorning,
                    AccumulatedDeaths = accumulated
                };
                var hunter = Room.Players.FirstOrDefault(p => p.Id == drainResult.HunterId);
                SetPhase(GamePhase.HunterShot, GameConstants.HunterShotSec, () => HandleHunterShot(drainResult.HunterId, null));
                EmitSystem($"Thợ Săn {hunter?.Name} đã gục ngã! Có {(int)GameConstants.HunterShotSec} giây để bắn phát súng cuối cùng!");
                BroadcastState();
                return;
            }

            Room.PendingHunter = null;

            if (resumeToMorning)
            {
                var killedIds = accumulated.Select(e => e.PlayerId).ToList();
                var killedNames = killedIds
                    .Select(id => Room.Players.FirstOrDefault(p => p.Id == id)?.Name)
                    .Where(n => !string.IsNullOrEmpty(n))
                    .Select(n => n!)
                    .ToList();
                string msg = killedNames.Count == 0
                    ? "Đêm qua là một đêm bình yên, không ai bị hại!"
                    : $"Đêm qua, {string.Join(", ", killedNames)} đã tử nạn!";

                Room.MorningAnnouncement = new MorningAnnouncement
                {
                    KilledIds = killedIds,
                    KilledNames = killedNames,
                    Message = msg
                };

                SetPhase(GamePhase.MorningAnnouncement, GameConstants.MorningAnnouncementSec, AfterMorningAnnouncement);
                EmitSystem(msg);
                BroadcastState();
                return;
            }

            // Day vote result flow
            if (!string.IsNullOrEmpty(Room.TannerWinnerId))
            {
                var winner = RoleRegistry.EvaluateWinCondition(Room);
                if (winner != null)
                {
                    EndGame(winner);
                    return;
                }
            }

            var extraDeaths = accumulated.Where(e => e.Cause != DeathCause.DayLynch).ToList();
            if (extraDeaths.Count > 0 && Room.VoteResult != null)
            {
                var extraNames = extraDeaths
                    .Select(e => Room.Players.FirstOrDefault(p => p.Id == e.PlayerId)?.Name)
                    .Where(n => !string.IsNullOrEmpty(n))
                    .ToList();
                if (extraNames.Count > 0)
                {
                    Room.VoteResult.Message += $" Kéo theo: {string.Join(", ", extraNames)} cũng đã ra đi!";
                }
            }

            SetPhase(GamePhase.VoteResult, GameConstants.VoteResultSec, AfterVoteResult);
            if (!string.IsNullOrEmpty(Room.VoteResult?.Message)) EmitSystem(Room.VoteResult!.Message);
            BroadcastState();
        }

        public void HandleHunterShot(string playerId, string? targetId)
        {
            if (Room.Phase != GamePhase.HunterShot || Room.PendingHunter == null)
                throw new InvalidOperationException("Hiện không phải lượt bắn của Thợ Săn.");
            if (Room.PendingHunter.HunterId != playerId)
                throw new InvalidOperationException("Chỉ Thợ Săn vừa bị hạ mới có thể bắn.");

            bool resumeToMorning = Room.PendingHunter.ResumeToMorning;
            var newEvents = new List<DeathEvent>();

            if (!string.IsNullOrEmpty(targetId))
            {
                var target = Room.Players.FirstOrDefault(p => p.Id == targetId && p.IsAlive && p.Id != playerId);
                if (target == null) throw new InvalidOperationException("Mục tiêu bắn của Thợ Săn không hợp lệ.");

                var effect = new HunterShotEffect
                {
                    HunterId = playerId,
                    TargetId = target.Id,
                    TriggeredAtUnixMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                };
                Room.ActiveHunterShotEffect = effect;
                OnHunterShotEffect?.Invoke(effect);
                EmitSystem($"ĐOÀNG! Thợ Săn đã bắn hạ {target.Name}!");
                newEvents.Add(new DeathEvent(target.Id, DeathCause.HunterShot, playerId));
            }
            else
            {
                EmitSystem("Thợ Săn đã không nổ súng.");
            }

            DrainDeathQueue(resumeToMorning, newEvents);
        }

        public void AfterMorningAnnouncement()
        {
            var winner = RoleRegistry.EvaluateWinCondition(Room);
            if (winner != null) { EndGame(winner); return; }
            StartDayDiscussion();
        }

        public void StartDayDiscussion()
        {
            Room.SkipDiscussionVotes.Clear();
            Room.DayVotes.Clear();
            Room.VoteResult = null;
            SetPhase(GamePhase.DayDiscussion, Math.Max(30f, Room.Settings.DiscussionTimeSec), StartDayVoting);
            EmitSystem($"Ngày thứ {Room.DayNumber} bắt đầu! Hãy thảo luận để tìm ra Ma Sói.");
            BroadcastState();
        }

        public void HandleSkipDiscussion(string playerId)
        {
            if (Room.Phase != GamePhase.DayDiscussion) throw new InvalidOperationException("Hiện không phải giai đoạn thảo luận.");
            var player = Room.Players.FirstOrDefault(p => p.Id == playerId && p.IsAlive);
            if (player == null) throw new InvalidOperationException("Chỉ người sống mới có thể bỏ phiếu bỏ qua.");

            if (!Room.SkipDiscussionVotes.Add(playerId)) Room.SkipDiscussionVotes.Remove(playerId);
            int livingCount = Room.Players.Count(p => p.IsAlive);
            BroadcastState();
            if (Room.SkipDiscussionVotes.Count > livingCount / 2)
            {
                StartDayVoting();
            }
        }

        public void StartDayVoting()
        {
            Room.DayVotes.Clear();
            SetPhase(GamePhase.DayVoting, Math.Max(15f, Room.Settings.VotingTimeSec), ResolveVoting);
            EmitSystem("Đã hết giờ thảo luận! Hãy bỏ phiếu treo cổ người khả nghi hoặc chọn bỏ qua.");
            BroadcastState();
        }

        public void HandleDayVote(string playerId, string targetId)
        {
            if (Room.Phase != GamePhase.DayVoting) throw new InvalidOperationException("Hiện không phải giai đoạn bỏ phiếu.");
            var voter = Room.Players.FirstOrDefault(p => p.Id == playerId && p.IsAlive);
            if (voter == null) throw new InvalidOperationException("Chỉ người sống mới có thể bỏ phiếu.");
            if (targetId != "SKIP" && !Room.Players.Any(p => p.Id == targetId && p.IsAlive))
                throw new InvalidOperationException("Mục tiêu bỏ phiếu không hợp lệ.");

            Room.DayVotes[playerId] = targetId;
            BroadcastState();

            var living = Room.Players.Where(p => p.IsAlive).ToList();
            if (living.Count > 0 && living.All(p => Room.DayVotes.ContainsKey(p.Id)) && FastTestMode)
            {
                ResolveVoting();
            }
        }

        public void ResolveVoting()
        {
            var tally = new Dictionary<string, int>();
            int skipVotes = 0;

            foreach (var kv in Room.DayVotes)
            {
                if (!Room.Players.Any(p => p.Id == kv.Key && p.IsAlive)) continue;
                if (kv.Value == "SKIP") skipVotes++;
                else if (Room.Players.Any(p => p.Id == kv.Value && p.IsAlive))
                    tally[kv.Value] = tally.TryGetValue(kv.Value, out int c) ? c + 1 : 1;
            }

            int maxVotes = 0;
            var top = new List<string>();
            foreach (var kv in tally)
            {
                if (kv.Value > maxVotes) { maxVotes = kv.Value; top = new List<string> { kv.Key }; }
                else if (kv.Value == maxVotes) top.Add(kv.Key);
            }

            if (top.Count == 1 && maxVotes > 0 && maxVotes > skipVotes)
            {
                var victim = Room.Players.FirstOrDefault(p => p.Id == top[0] && p.IsAlive);
                if (victim != null)
                {
                    string roleName = victim.Role.HasValue ? RoleRegistry.GetDefinition(victim.Role.Value).DisplayName : string.Empty;
                    Room.VoteResult = new VoteResult
                    {
                        LynchedId = victim.Id,
                        LynchedName = victim.Name,
                        LynchedRole = victim.Role,
                        IsTie = false,
                        Tally = tally,
                        SkipVotes = skipVotes,
                        Message = Room.Settings.RevealRoleOnDeath
                            ? $"{victim.Name} đã bị treo cổ với {maxVotes} phiếu bầu! (Vai trò: {roleName})"
                            : $"{victim.Name} đã bị treo cổ với {maxVotes} phiếu bầu!"
                    };
                    DrainDeathQueue(resumeToMorning: false, new List<DeathEvent> { new DeathEvent(victim.Id, DeathCause.DayLynch) });
                    return;
                }
            }

            Room.VoteResult = new VoteResult
            {
                IsTie = true,
                Tally = tally,
                SkipVotes = skipVotes,
                Message = "Phiếu bầu hòa hoặc đa số bỏ qua — hôm nay không ai bị treo cổ!"
            };

            SetPhase(GamePhase.VoteResult, GameConstants.VoteResultSec, AfterVoteResult);
            EmitSystem(Room.VoteResult.Message);
            BroadcastState();
        }

        public void AfterVoteResult()
        {
            var winner = RoleRegistry.EvaluateWinCondition(Room);
            if (winner != null) { EndGame(winner); return; }
            Room.DayNumber += 1;
            StartNight();
        }

        public void EndGame(WinnerInfo winner)
        {
            Room.Winner = winner;
            SetPhase(GamePhase.GameOver, 0f, null);
            EmitSystem($"Trò chơi kết thúc! {winner.Reason}");
            BroadcastState();
        }

        public void PlayAgain(string hostId)
        {
            if (Room.HostId != hostId) throw new InvalidOperationException("Chỉ chủ phòng mới có thể chơi lại.");
            if (Room.Phase != GamePhase.GameOver) throw new InvalidOperationException("Trận đấu chưa kết thúc.");

            _deathQueue.Clear();
            Room.Phase = GamePhase.Lobby;
            Room.DayNumber = 0;
            Room.Lovers = null;
            Room.SilencedPlayerId = null;
            Room.WolfDoubleBiteNight = null;
            Room.VillagerPowersDisabledFromNight = null;
            Room.TannerWinnerId = null;
            Room.PendingHunter = null;
            Room.ActiveHunterShotEffect = null;
            Room.Winner = null;
            Room.MorningAnnouncement = null;
            Room.VoteResult = null;
            Room.NightState = null;
            Room.DayVotes.Clear();
            Room.SkipDiscussionVotes.Clear();

            foreach (var p in Room.Players)
            {
                p.IsAlive = true;
                p.Role = null;
                p.TurnedWerewolf = false;
                p.ElderLives = 2;
                p.HasAlphaCurse = true;
                p.LastProtectedId = null;
                p.LastSilencedId = null;
                p.WitchPotions = new WitchPotions { HasHeal = true, HasPoison = true };
                p.SeerHistory.Clear();
                p.WolfSeerHistory.Clear();
                p.PrivateNotices.Clear();
            }

            BroadcastState();
        }

        // ==================== PRIVATE STATE, VOICE ROUTING & BOT AI ====================

        public PrivatePlayerState GetPrivateState(string playerId)
        {
            var player = Room.Players.FirstOrDefault(p => p.Id == playerId)
                ?? throw new InvalidOperationException("Không tìm thấy người chơi.");

            string? loverId = null;
            string? loverName = null;
            if (Room.Lovers != null && Room.Lovers.Length == 2 && (Room.Lovers[0] == playerId || Room.Lovers[1] == playerId))
            {
                loverId = Room.Lovers[0] == playerId ? Room.Lovers[1] : Room.Lovers[0];
                loverName = Room.Players.FirstOrDefault(p => p.Id == loverId)?.Name;
            }

            return new PrivatePlayerState
            {
                PlayerId = playerId,
                Role = player.Role,
                EffectiveFaction = player.Role.HasValue ? RoleRegistry.GetEffectiveFaction(player) : (Faction?)null,
                TurnedWerewolf = player.TurnedWerewolf,
                ElderLives = player.ElderLives,
                HasAlphaCurse = player.HasAlphaCurse,
                WerewolfTeammateIds = RoleRegistry.IsWolfPackMember(player)
                    ? Room.Players.Where(p => RoleRegistry.IsWolfPackMember(p) && p.Id != playerId).Select(p => p.Id).ToList()
                    : new List<string>(),
                LoverId = loverId,
                LoverName = loverName,
                LoversMixedFaction = loverId != null && RoleRegistry.IsMixedFactionLovers(Room),
                IsSilenced = Room.SilencedPlayerId == playerId,
                VillagerPowersDisabled = RoleRegistry.AreVillagerPowersDisabled(Room),
                LastProtectedId = player.Role == RoleId.Bodyguard ? player.LastProtectedId : null,
                LastSilencedId = player.Role == RoleId.Silencer ? player.LastSilencedId : null,
                WitchPotions = player.Role == RoleId.Witch ? player.WitchPotions.Clone() : new WitchPotions { HasHeal = false, HasPoison = false },
                SeerHistory = player.Role == RoleId.Seer ? new List<SeerResult>(player.SeerHistory) : new List<SeerResult>(),
                WolfSeerHistory = player.Role == RoleId.WolfSeer ? new List<WolfSeerResult>(player.WolfSeerHistory) : new List<WolfSeerResult>(),
                CanHunterShoot = Room.Phase == GamePhase.HunterShot && Room.PendingHunter?.HunterId == playerId,
                PrivateNotices = new List<string>(player.PrivateNotices)
            };
        }

        public List<VoiceRoutingDirective> GetAllVoiceRoutings() =>
            Room.Players.Select(p => RoleRegistry.ComputeVoiceRouting(Room, p)).ToList();

        public void ExecuteBotActionsForCurrentPhase()
        {
            var living = Room.Players.Where(p => p.IsAlive).ToList();
            var bots = Room.Players.Where(p => p.IsBot).ToList();

            foreach (var bot in bots)
            {
                try
                {
                    if (Room.Phase == GamePhase.HunterShot && Room.PendingHunter?.HunterId == bot.Id)
                    {
                        var pool = living.Where(p => p.Id != bot.Id).ToList();
                        HandleHunterShot(bot.Id, pool.Count > 0 ? pool[_rng.Next(pool.Count)].Id : null);
                        return;
                    }
                    if (!bot.IsAlive) continue;

                    if (Room.Phase == GamePhase.NightCupid && bot.Role == RoleId.Cupid && living.Count >= 2)
                    {
                        var pick = living.OrderBy(_ => _rng.Next()).Take(2).Select(p => p.Id).ToList();
                        HandleCupidLink(bot.Id, pick);
                    }
                    else if (Room.Phase == GamePhase.NightBodyguard && bot.Role == RoleId.Bodyguard)
                    {
                        var pool = living.Where(p => p.Id != bot.LastProtectedId && (Room.Settings.Rules.BodyguardCanSelfProtect || p.Id != bot.Id)).ToList();
                        if (pool.Count > 0) HandleBodyguardProtect(bot.Id, pool[_rng.Next(pool.Count)].Id);
                    }
                    else if (Room.Phase == GamePhase.NightSilencer && bot.Role == RoleId.Silencer)
                    {
                        var pool = living.Where(p => p.Id != bot.LastSilencedId).ToList();
                        if (pool.Count > 0) HandleSilencerMute(bot.Id, pool[_rng.Next(pool.Count)].Id);
                    }
                    else if (Room.Phase == GamePhase.NightWerewolf && RoleRegistry.IsWolfPackMember(bot))
                    {
                        if (bot.Role == RoleId.WolfSeer && !EnsureNightState().WolfSeerSubmitted)
                        {
                            var inspectPool = living.Where(p => p.Id != bot.Id).ToList();
                            if (inspectPool.Count > 0) HandleWolfSeerInspect(bot.Id, inspectPool[_rng.Next(inspectPool.Count)].Id);
                        }
                        var pool = living.Where(p => !RoleRegistry.IsWolfPackMember(p)).ToList();
                        int maxT = Room.WolfDoubleBiteNight == Room.DayNumber ? 2 : 1;
                        if (pool.Count > 0)
                            HandleWerewolfVote(bot.Id, pool.OrderBy(_ => _rng.Next()).Take(maxT).Select(p => p.Id).ToList());
                    }
                    else if (Room.Phase == GamePhase.NightAlphaWolf && bot.Role == RoleId.AlphaWolf && bot.HasAlphaCurse)
                    {
                        HandleAlphaWolfCurse(bot.Id, _rng.Next(100) < 35);
                    }
                    else if (Room.Phase == GamePhase.NightWitch && bot.Role == RoleId.Witch)
                    {
                        HandleWitchAction(bot.Id, save: false, null, null);
                    }
                    else if (Room.Phase == GamePhase.NightSerialKiller && bot.Role == RoleId.SerialKiller)
                    {
                        var pool = living.Where(p => p.Id != bot.Id).ToList();
                        if (pool.Count > 0) HandleSerialKillerKill(bot.Id, pool[_rng.Next(pool.Count)].Id);
                    }
                    else if (Room.Phase == GamePhase.NightSeer && bot.Role == RoleId.Seer)
                    {
                        var pool = living.Where(p => p.Id != bot.Id).ToList();
                        if (pool.Count > 0) HandleSeerInspect(bot.Id, pool[_rng.Next(pool.Count)].Id);
                    }
                    else if (Room.Phase == GamePhase.DayVoting)
                    {
                        var pool = living.Where(p => p.Id != bot.Id).ToList();
                        HandleDayVote(bot.Id, pool.Count == 0 || _rng.Next(100) < 20 ? "SKIP" : pool[_rng.Next(pool.Count)].Id);
                    }
                }
                catch
                {
                    // Ignore stale bot actions if phase already advanced
                }
            }
        }

        private NightState EnsureNightState() => Room.NightState ??= new NightState();
        private List<PlayerState> GetLivingWolves() => Room.Players.Where(p => p.IsAlive && RoleRegistry.IsWolfPackMember(p)).ToList();

        private PlayerState RequireLivingPlayer(string playerId, RoleId expectedRole)
        {
            var player = Room.Players.FirstOrDefault(p => p.Id == playerId);
            if (player == null || !player.IsAlive || player.Role != expectedRole)
                throw new InvalidOperationException($"Bạn không có quyền sử dụng kỹ năng {RoleRegistry.GetDefinition(expectedRole).DisplayName}.");
            return player;
        }

        private void Shuffle<T>(List<T> list)
        {
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = _rng.Next(i + 1);
                (list[i], list[j]) = (list[j], list[i]);
            }
        }

        private void EmitSystem(string message) => OnSystemMessage?.Invoke(message);

        private void BroadcastState()
        {
            OnRoomStateChanged?.Invoke(Room);
            foreach (var p in Room.Players)
            {
                if (!p.IsBot) OnPrivateStateChanged?.Invoke(p, GetPrivateState(p.Id));
            }
            OnVoiceRoutingUpdated?.Invoke(GetAllVoiceRoutings());
        }
    }
}
