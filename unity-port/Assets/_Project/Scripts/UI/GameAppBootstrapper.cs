using System;
using UnityEngine;
using Unity.Netcode;
using MaSoi3D.Core;
using MaSoi3D.Networking;
using MaSoi3D.Scene3D;
using MaSoi3D.Voice;

namespace MaSoi3D.UI
{
    /// <summary>
    /// Top-level runtime bootstrapper that initializes Unity Services, connects Vivox Voice on room join,
    /// and synchronizes LobbyScreenUI, GameHudUI, and CampfireSceneCoordinator across all game phases.
    /// </summary>
    public class GameAppBootstrapper : MonoBehaviour
    {
        [SerializeField] private LobbyScreenUI? lobbyUI;
        [SerializeField] private GameHudUI? gameHudUI;
        [SerializeField] private VoiceSettingsUI? voiceSettingsUI;
        [SerializeField] private CampfireSceneCoordinator? sceneCoordinator;

        private string _localPlayerId = string.Empty;

        private async void Start()
        {
            Application.runInBackground = true;

            if (NetworkManagerController.Instance != null)
            {
                NetworkManagerController.Instance.OnConnectedAsHost += HandleConnected;
                NetworkManagerController.Instance.OnConnectedAsClient += HandleConnected;
                NetworkManagerController.Instance.OnDisconnected += HandleDisconnected;
                await NetworkManagerController.Instance.InitializeUnityServicesAsync();
            }

            SetInGameActive(false);
        }

        private void Update()
        {
            var bridge = GameSessionNetworkBridge.Instance;
            if (bridge == null || !bridge.IsSpawned) return;

            // On Host, directly mirror authoritative GameStateMachine state to local UI & 3D scene
            if (bridge.IsServer && bridge.ServerStateMachine != null)
            {
                var room = bridge.ServerStateMachine.Room;
                string hostId = room.HostId;
                _localPlayerId = hostId;
                sceneCoordinator?.SetLocalPlayerId(hostId);

                bool inLobby = room.Phase == GamePhase.Lobby;
                SetInGameActive(!inLobby);

                if (inLobby)
                {
                    lobbyUI?.RefreshWaitingRoom(room, hostId);
                }
                else
                {
                    var priv = bridge.ServerStateMachine.GetPrivateState(hostId);
                    sceneCoordinator?.SyncRoomState(room, priv);
                    gameHudUI?.RefreshState(room, priv);
                }
            }
        }

        private async void HandleConnected()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;

            ulong localClientId = NetworkManager.Singleton != null ? NetworkManager.Singleton.LocalClientId : 0;
            _localPlayerId = $"client_{localClientId}";
            sceneCoordinator?.SetLocalPlayerId(_localPlayerId);

            if (VoiceChatManager.Instance != null)
            {
                await VoiceChatManager.Instance.InitializeAndLoginAsync(
                    _localPlayerId,
                    net.LocalPlayerName,
                    net.CurrentRoomCode);
            }
        }

        private async void HandleDisconnected()
        {
            SetInGameActive(false);
            lobbyUI?.ShowLanding();
            if (VoiceChatManager.Instance != null)
            {
                await VoiceChatManager.Instance.LeaveAllAndLogoutAsync();
            }
        }

        private void SetInGameActive(bool inGame)
        {
            if (lobbyUI != null) lobbyUI.gameObject.SetActive(!inGame);
            if (gameHudUI != null) gameHudUI.gameObject.SetActive(inGame);
        }

        private void OnDestroy()
        {
            if (NetworkManagerController.Instance != null)
            {
                NetworkManagerController.Instance.OnConnectedAsHost -= HandleConnected;
                NetworkManagerController.Instance.OnConnectedAsClient -= HandleConnected;
                NetworkManagerController.Instance.OnDisconnected -= HandleDisconnected;
            }
        }
    }
}
