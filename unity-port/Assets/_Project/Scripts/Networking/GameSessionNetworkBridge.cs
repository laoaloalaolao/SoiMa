#nullable enable

using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using Unity.Collections;
using Unity.Netcode;
using MaSoi3D.Core;

namespace MaSoi3D.Networking
{
    public class GameSessionNetworkBridge : NetworkBehaviour
    {
        public static GameSessionNetworkBridge? Instance { get; private set; }

        public GameStateMachine? ServerStateMachine => _gsm;

        public NetworkVariable<FixedString32Bytes> RoomCode = new NetworkVariable<FixedString32Bytes>(
            default,
            NetworkVariableReadPermission.Everyone,
            NetworkVariableWritePermission.Server);

        public NetworkVariable<GamePhase> CurrentPhase = new NetworkVariable<GamePhase>(
            GamePhase.Lobby,
            NetworkVariableReadPermission.Everyone,
            NetworkVariableWritePermission.Server);

        public NetworkVariable<int> DayNumber = new NetworkVariable<int>(
            0,
            NetworkVariableReadPermission.Everyone,
            NetworkVariableWritePermission.Server);

        public NetworkVariable<float> PhaseRemainingSec = new NetworkVariable<float>(
            0f,
            NetworkVariableReadPermission.Everyone,
            NetworkVariableWritePermission.Server);

        public NetworkVariable<FixedString64Bytes> SilencedPlayerId = new NetworkVariable<FixedString64Bytes>(
            default,
            NetworkVariableReadPermission.Everyone,
            NetworkVariableWritePermission.Server);

        public NetworkVariable<bool> VillagerPowersDisabled = new NetworkVariable<bool>(
            false,
            NetworkVariableReadPermission.Everyone,
            NetworkVariableWritePermission.Server);

        public event Action<NetworkVoiceRoutingPayload>? OnVoiceRoutingDirectiveReceived;
        public event Action<NetworkChatPayload>? OnChatMessageReceived;
        public event Action<NetworkSeerResultPayload>? OnSeerResultReceived;
        public event Action<NetworkWolfSeerResultPayload>? OnWolfSeerResultReceived;
        public event Action<NetworkHunterShotPayload>? OnHunterShotEffectReceived;
        public event Action<string>? OnErrorToastReceived;
        public event Action<string>? OnSystemMessageReceived;

        private GameStateMachine? _gsm;
        private readonly Dictionary<ulong, string> _clientToPlayerId = new Dictionary<ulong, string>();

        public override void OnNetworkSpawn()
        {
            base.OnNetworkSpawn();
            Instance = this;

            if (IsServer)
            {
                InitializeServerSession();
            }

            if (IsClient && !IsServer)
            {
                var controller = NetworkManagerController.Instance;
                string localName = controller != null && !string.IsNullOrWhiteSpace(controller.LocalPlayerName)
                    ? controller.LocalPlayerName
                    : $"Player_{NetworkManager.LocalClientId}";

                var localAppearance = controller != null
                    ? NetworkAppearancePayload.FromAppearance(controller.LocalAppearance)
                    : default;

                RegisterPlayerServerRpc(new FixedString64Bytes(localName), localAppearance);
            }
        }

        public override void OnNetworkDespawn()
        {
            if (IsServer)
            {
                TeardownServerSession();
            }

            if (Instance == this)
            {
                Instance = null;
            }

            base.OnNetworkDespawn();
        }

        private void Update()
        {
            if (!IsServer || _gsm == null)
            {
                return;
            }

            _gsm.Tick(Time.deltaTime);
            PhaseRemainingSec.Value = _gsm.Room.PhaseRemainingSec;
        }

        private void InitializeServerSession()
        {
            var controller = NetworkManagerController.Instance;

            string code = RoomCode.Value.Length > 0
                ? RoomCode.Value.ToString()
                : GenerateRoomCode();

            string hostName = controller != null && !string.IsNullOrWhiteSpace(controller.LocalPlayerName)
                ? controller.LocalPlayerName
                : "Host";

            var hostAppearance = controller != null ? controller.LocalAppearance : default;
            string hostPlayerId = $"host_{NetworkManager.ServerClientId}";

            _clientToPlayerId.Clear();
            _clientToPlayerId[NetworkManager.ServerClientId] = hostPlayerId;

            _gsm = new GameStateMachine(
                code,
                hostPlayerId,
                hostName,
                NetworkManager.ServerClientId,
                hostAppearance);

            _gsm.OnRoomStateChanged += HandleRoomStateChanged;
            _gsm.OnVoiceRoutingUpdated += HandleVoiceRoutingUpdated;
            _gsm.OnSeerResult += HandleSeerResult;
            _gsm.OnWolfSeerResult += HandleWolfSeerResult;
            _gsm.OnHunterShotEffect += HandleHunterShotEffect;
            _gsm.OnSystemMessage += HandleSystemMessage;

            if (NetworkManager != null)
            {
                NetworkManager.OnClientDisconnectCallback += HandleClientDisconnected;
            }

            SyncRoomNetworkVariables(_gsm.Room);
        }

        private void TeardownServerSession()
        {
            if (NetworkManager != null)
            {
                NetworkManager.OnClientDisconnectCallback -= HandleClientDisconnected;
            }

            if (_gsm != null)
            {
                _gsm.OnRoomStateChanged -= HandleRoomStateChanged;
                _gsm.OnVoiceRoutingUpdated -= HandleVoiceRoutingUpdated;
                _gsm.OnSeerResult -= HandleSeerResult;
                _gsm.OnWolfSeerResult -= HandleWolfSeerResult;
                _gsm.OnHunterShotEffect -= HandleHunterShotEffect;
                _gsm.OnSystemMessage -= HandleSystemMessage;
                _gsm = null;
            }

            _clientToPlayerId.Clear();
        }

        private void HandleRoomStateChanged(RoomState room)
        {
            if (!IsServer)
            {
                return;
            }

            SyncRoomNetworkVariables(room);
        }

        private void SyncRoomNetworkVariables(RoomState room)
        {
            RoomCode.Value = new FixedString32Bytes(room.RoomCode ?? string.Empty);
            CurrentPhase.Value = room.Phase;
            DayNumber.Value = room.DayNumber;
            PhaseRemainingSec.Value = room.PhaseRemainingSec;
            SilencedPlayerId.Value = new FixedString64Bytes(room.SilencedPlayerId ?? string.Empty);
            VillagerPowersDisabled.Value = room.VillagerPowersDisabled;
        }

        private void HandleVoiceRoutingUpdated(IEnumerable<VoiceRoutingDirective> directives)
        {
            if (!IsServer || _gsm == null)
            {
                return;
            }

            foreach (var directive in directives)
            {
                var player = _gsm.Room.Players.FirstOrDefault(p => p.Id == directive.PlayerId);
                if (player == null || player.IsBot)
                {
                    continue;
                }

                var payload = NetworkVoiceRoutingPayload.FromDirective(directive);
                var targetClientRpcParams = CreateTargetClientParams(player.ClientId);
                ApplyVoiceRoutingClientRpc(payload, targetClientRpcParams);
            }
        }

        private void HandleSeerResult(SeerResult result)
        {
            if (!IsServer || _gsm == null)
            {
                return;
            }

            var seer = _gsm.Room.Players.FirstOrDefault(p => p.Id == result.SeerPlayerId);
            if (seer == null || seer.IsBot)
            {
                return;
            }

            var payload = new NetworkSeerResultPayload
            {
                TargetId = new FixedString64Bytes(result.TargetId ?? string.Empty),
                TargetName = new FixedString64Bytes(result.TargetName ?? string.Empty),
                IsWerewolf = result.IsWerewolf
            };

            ReceiveSeerResultClientRpc(payload, CreateTargetClientParams(seer.ClientId));
        }

        private void HandleWolfSeerResult(WolfSeerResult result)
        {
            if (!IsServer || _gsm == null)
            {
                return;
            }

            var wolfSeer = _gsm.Room.Players.FirstOrDefault(p => p.Id == result.WolfSeerPlayerId);
            if (wolfSeer == null || wolfSeer.IsBot)
            {
                return;
            }

            var payload = new NetworkWolfSeerResultPayload
            {
                TargetId = new FixedString64Bytes(result.TargetId ?? string.Empty),
                TargetName = new FixedString64Bytes(result.TargetName ?? string.Empty),
                Role = result.Role
            };

            ReceiveWolfSeerResultClientRpc(payload, CreateTargetClientParams(wolfSeer.ClientId));
        }

        private void HandleHunterShotEffect(HunterShotEffect effect)
        {
            if (!IsServer)
            {
                return;
            }

            var payload = new NetworkHunterShotPayload
            {
                HunterId = new FixedString64Bytes(effect.HunterId ?? string.Empty),
                HunterName = new FixedString64Bytes(effect.HunterName ?? string.Empty),
                TargetId = new FixedString64Bytes(effect.TargetId ?? string.Empty),
                TargetName = new FixedString64Bytes(effect.TargetName ?? string.Empty)
            };

            ReceiveHunterShotEffectClientRpc(payload);
        }

        private void HandleSystemMessage(string message)
        {
            if (!IsServer)
            {
                return;
            }

            BroadcastSystemMessageClientRpc(message ?? string.Empty);
        }

        private void HandleClientDisconnected(ulong clientId)
        {
            if (!IsServer || _gsm == null)
            {
                return;
            }

            string? playerId = null;
            if (_clientToPlayerId.TryGetValue(clientId, out var mappedId))
            {
                playerId = mappedId;
                _clientToPlayerId.Remove(clientId);
            }
            else
            {
                var found = _gsm.Room.Players.FirstOrDefault(p => !p.IsBot && p.ClientId == clientId);
                playerId = found?.Id;
            }

            if (string.IsNullOrEmpty(playerId))
            {
                return;
            }

            try
            {
                _gsm.RemovePlayer(playerId);
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[GameSessionNetworkBridge] Failed to remove disconnected player {playerId}: {ex.Message}");
            }
        }

        #region ServerRpcs

        [ServerRpc(RequireOwnership = false)]
        public void RegisterPlayerServerRpc(FixedString64Bytes playerName, NetworkAppearancePayload appearance, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();

                string cleanName = playerName.ToString().Trim();
                if (string.IsNullOrEmpty(cleanName))
                {
                    cleanName = $"Player_{senderClientId}";
                }

                if (_clientToPlayerId.TryGetValue(senderClientId, out string? existingId))
                {
                    _gsm!.UpdatePlayerAppearance(existingId, appearance.ToAppearance());
                    return;
                }

                string newPlayerId = $"p_{senderClientId}_{Guid.NewGuid().ToString("N").Substring(0, 8)}";
                _gsm!.AddPlayer(newPlayerId, cleanName, senderClientId, appearance.ToAppearance());
                _clientToPlayerId[senderClientId] = newPlayerId;
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void UpdateAppearanceServerRpc(NetworkAppearancePayload appearance, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.UpdatePlayerAppearance(senderId, appearance.ToAppearance());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void ApplyPresetServerRpc(PresetId presetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.ApplyPreset(senderId, presetId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void RerollRolesServerRpc(ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.RerollRoles(senderId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void AutoFillHybridServerRpc(ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.AutoFillHybrid(senderId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void ImportConfigServerRpc(FixedString512Bytes rawConfig, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.ImportConfig(senderId, rawConfig.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void AddBotServerRpc(ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.AddBot(senderId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void RemoveBotServerRpc(FixedString64Bytes botId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.RemoveBot(senderId, botId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void StartGameServerRpc(ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.StartGame(senderId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void PlayAgainServerRpc(ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.PlayAgain(senderId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitCupidLinkServerRpc(FixedString64Bytes target1, FixedString64Bytes target2, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitCupidLink(senderId, target1.ToString(), target2.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitBodyguardServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitBodyguard(senderId, targetId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitSilencerServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitSilencer(senderId, targetId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitWerewolfVoteServerRpc(FixedString64Bytes target1, FixedString64Bytes target2, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                string? optionalSecondTarget = target2.Length > 0 ? target2.ToString() : null;
                _gsm!.SubmitWerewolfVote(senderId, target1.ToString(), optionalSecondTarget);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitWolfSeerInspectServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitWolfSeerInspect(senderId, targetId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitAlphaCurseServerRpc(bool curse, FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                string? optionalTarget = targetId.Length > 0 ? targetId.ToString() : null;
                _gsm!.SubmitAlphaCurse(senderId, curse, optionalTarget);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitWitchActionServerRpc(bool save, FixedString64Bytes saveTargetId, FixedString64Bytes poisonTargetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                string? optionalSaveTarget = saveTargetId.Length > 0 ? saveTargetId.ToString() : null;
                string? optionalPoisonTarget = poisonTargetId.Length > 0 ? poisonTargetId.ToString() : null;
                _gsm!.SubmitWitchAction(senderId, save, optionalSaveTarget, optionalPoisonTarget);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitSerialKillerServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitSerialKiller(senderId, targetId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitSeerInspectServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitSeerInspect(senderId, targetId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitHunterShotServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SubmitHunterShot(senderId, targetId.ToString());
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SkipDiscussionServerRpc(ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                _gsm!.SkipDiscussion(senderId);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SubmitDayVoteServerRpc(FixedString64Bytes targetId, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                string? optionalTarget = targetId.Length > 0 ? targetId.ToString() : null;
                _gsm!.SubmitDayVote(senderId, optionalTarget);
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        [ServerRpc(RequireOwnership = false)]
        public void SendChatServerRpc(ChatChannelKind channel, FixedString512Bytes text, ServerRpcParams rpcParams = default)
        {
            ulong senderClientId = rpcParams.Receive.SenderClientId;
            try
            {
                EnsureServerStateMachine();
                string senderId = RequirePlayerId(senderClientId);
                var sender = RequirePlayer(senderId);
                var room = _gsm!.Room;

                string messageText = text.ToString().Trim();
                if (string.IsNullOrEmpty(messageText))
                {
                    return;
                }

                // Dead players may only chat in Ghost channel; living players cannot use Ghost channel.
                if (!sender.IsAlive)
                {
                    if (channel != ChatChannelKind.Ghost)
                    {
                        throw new InvalidOperationException("Dead players can only speak in Ghost chat.");
                    }
                }
                else if (channel == ChatChannelKind.Ghost)
                {
                    throw new InvalidOperationException("Living players cannot send messages in Ghost chat.");
                }

                // Silenced player cannot speak in Public chat.
                if (channel == ChatChannelKind.Public
                    && !string.IsNullOrEmpty(room.SilencedPlayerId)
                    && string.Equals(room.SilencedPlayerId, sender.Id, StringComparison.Ordinal))
                {
                    throw new InvalidOperationException("You have been silenced and cannot speak in public chat.");
                }

                // Wolf-pack chat is restricted to living Werewolf pack members during Night phases only.
                if (channel == ChatChannelKind.Werewolf)
                {
                    if (!IsWerewolfPackMember(sender))
                    {
                        throw new InvalidOperationException("Only Werewolf pack members can use Wolf chat.");
                    }

                    if (!IsNightPhase(room.Phase))
                    {
                        throw new InvalidOperationException("Wolf-pack chat is only available during Night phases.");
                    }
                }

                var payload = new NetworkChatPayload
                {
                    SenderId = new FixedString64Bytes(sender.Id),
                    SenderName = new FixedString64Bytes(sender.Name),
                    Channel = channel,
                    Text = new FixedString512Bytes(messageText),
                    TimestampUnixMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                };

                switch (channel)
                {
                    case ChatChannelKind.Public:
                        ReceiveChatMessageClientRpc(payload);
                        break;

                    case ChatChannelKind.Ghost:
                    {
                        var ghostClientIds = room.Players
                            .Where(p => !p.IsBot && !p.IsAlive)
                            .Select(p => p.ClientId)
                            .Distinct()
                            .ToList();

                        if (ghostClientIds.Count > 0)
                        {
                            ReceiveChatMessageClientRpc(payload, CreateTargetClientsParams(ghostClientIds));
                        }
                        break;
                    }

                    case ChatChannelKind.Werewolf:
                    {
                        var wolfClientIds = room.Players
                            .Where(p => !p.IsBot && p.IsAlive && IsWerewolfPackMember(p))
                            .Select(p => p.ClientId)
                            .Distinct()
                            .ToList();

                        if (wolfClientIds.Count > 0)
                        {
                            ReceiveChatMessageClientRpc(payload, CreateTargetClientsParams(wolfClientIds));
                        }
                        break;
                    }

                    default:
                        throw new InvalidOperationException($"Unsupported chat channel: {channel}");
                }
            }
            catch (Exception ex)
            {
                SendErrorToastClientRpc(ex.Message, CreateTargetClientParams(senderClientId));
            }
        }

        #endregion

        #region ClientRpcs

        [ClientRpc]
        private void ApplyVoiceRoutingClientRpc(NetworkVoiceRoutingPayload payload, ClientRpcParams clientRpcParams = default)
        {
            OnVoiceRoutingDirectiveReceived?.Invoke(payload);
        }

        [ClientRpc]
        private void ReceiveChatMessageClientRpc(NetworkChatPayload payload, ClientRpcParams clientRpcParams = default)
        {
            OnChatMessageReceived?.Invoke(payload);
        }

        [ClientRpc]
        private void ReceiveSeerResultClientRpc(NetworkSeerResultPayload payload, ClientRpcParams clientRpcParams = default)
        {
            OnSeerResultReceived?.Invoke(payload);
        }

        [ClientRpc]
        private void ReceiveWolfSeerResultClientRpc(NetworkWolfSeerResultPayload payload, ClientRpcParams clientRpcParams = default)
        {
            OnWolfSeerResultReceived?.Invoke(payload);
        }

        [ClientRpc]
        private void ReceiveHunterShotEffectClientRpc(NetworkHunterShotPayload payload, ClientRpcParams clientRpcParams = default)
        {
            OnHunterShotEffectReceived?.Invoke(payload);
        }

        [ClientRpc]
        private void SendErrorToastClientRpc(string message, ClientRpcParams clientRpcParams = default)
        {
            OnErrorToastReceived?.Invoke(message);
        }

        [ClientRpc]
        private void BroadcastSystemMessageClientRpc(string message)
        {
            OnSystemMessageReceived?.Invoke(message);
        }

        #endregion

        #region Helpers

        private void EnsureServerStateMachine()
        {
            if (!IsServer || _gsm == null)
            {
                throw new InvalidOperationException("Game session is not initialized on the server.");
            }
        }

        private string RequirePlayerId(ulong clientId)
        {
            if (_clientToPlayerId.TryGetValue(clientId, out string? mappedId) && !string.IsNullOrEmpty(mappedId))
            {
                return mappedId;
            }

            if (_gsm != null)
            {
                var found = _gsm.Room.Players.FirstOrDefault(p => !p.IsBot && p.ClientId == clientId);
                if (found != null)
                {
                    _clientToPlayerId[clientId] = found.Id;
                    return found.Id;
                }
            }

            throw new InvalidOperationException("Player is not registered in this room.");
        }

        private PlayerState RequirePlayer(string playerId)
        {
            var player = _gsm!.Room.Players.FirstOrDefault(p => p.Id == playerId);
            if (player == null)
            {
                throw new InvalidOperationException("Player record not found in this room.");
            }

            return player;
        }

        private static bool IsWerewolfPackMember(PlayerState player)
        {
            return player.Faction == Faction.Werewolf;
        }

        private static bool IsNightPhase(GamePhase phase)
        {
            return phase.ToString().StartsWith("Night", StringComparison.Ordinal);
        }

        private static ClientRpcParams CreateTargetClientParams(ulong clientId)
        {
            return new ClientRpcParams
            {
                Send = new ClientRpcSendParams
                {
                    TargetClientIds = new[] { clientId }
                }
            };
        }

        private static ClientRpcParams CreateTargetClientsParams(IReadOnlyList<ulong> clientIds)
        {
            return new ClientRpcParams
            {
                Send = new ClientRpcSendParams
                {
                    TargetClientIds = clientIds
                }
            };
        }

        private static string GenerateRoomCode()
        {
            const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
            char[] buffer = new char[6];
            for (int i = 0; i < buffer.Length; i++)
            {
                buffer[i] = alphabet[UnityEngine.Random.Range(0, alphabet.Length)];
            }

            return new string(buffer);
        }

        #endregion
    }
}
