using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
using MaSoi3D.Core;
using MaSoi3D.Networking;

namespace MaSoi3D.UI
{
    /// <summary>
    /// Landing & Waiting Room Lobby UI supporting Unity Relay (6-char Join Code),
    /// LAN UDP Discovery auto-list, character appearance customization, Bot controls, and LobbyRoleSetupUI.
    /// </summary>
    public class LobbyScreenUI : MonoBehaviour
    {
        [Header("Root Panels")]
        [SerializeField] private GameObject? landingPanel;
        [SerializeField] private GameObject? waitingRoomPanel;

        [Header("Landing Controls")]
        [SerializeField] private TMP_InputField? playerNameInput;
        [SerializeField] private TMP_InputField? joinCodeInput;
        [SerializeField] private Button? hostRelayButton;
        [SerializeField] private Button? joinRelayButton;
        [SerializeField] private Button? hostLanButton;
        [SerializeField] private TMP_InputField? lanIpInput;
        [SerializeField] private Button? joinLanDirectButton;
        [SerializeField] private Transform? lanRoomsContainer;
        [SerializeField] private TMP_Text? statusText;

        [Header("Waiting Room Controls")]
        [SerializeField] private TMP_Text? roomCodeText;
        [SerializeField] private Button? copyRoomCodeButton;
        [SerializeField] private TMP_Text? playerCountText;
        [SerializeField] private Transform? playerListContainer;
        [SerializeField] private Button? addBotButton;
        [SerializeField] private Button? startGameButton;
        [SerializeField] private Button? leaveRoomButton;
        [SerializeField] private LobbyRoleSetupUI? roleSetupUI;
        [SerializeField] private LanDiscoveryService? lanDiscovery;

        private const string PrefNameKey = "masoi3d_player_name";
        private PlayerAppearance _appearance = new PlayerAppearance();
        private string _currentRoomCode = string.Empty;

        private void Awake()
        {
            if (playerNameInput != null)
            {
                playerNameInput.text = PlayerPrefs.GetString(PrefNameKey, "Người Chơi");
                playerNameInput.onValueChanged.AddListener(v => PlayerPrefs.SetString(PrefNameKey, v));
            }

            hostRelayButton?.onClick.AddListener(OnHostRelayClicked);
            joinRelayButton?.onClick.AddListener(OnJoinRelayClicked);
            hostLanButton?.onClick.AddListener(OnHostLanClicked);
            joinLanDirectButton?.onClick.AddListener(OnJoinLanDirectClicked);
            copyRoomCodeButton?.onClick.AddListener(() =>
            {
                if (!string.IsNullOrEmpty(_currentRoomCode)) GUIUtility.systemCopyBuffer = _currentRoomCode;
            });
            addBotButton?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.AddBotServerRpc());
            startGameButton?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.StartGameServerRpc());
            leaveRoomButton?.onClick.AddListener(() =>
            {
                NetworkManagerController.Instance?.Disconnect();
                ShowLanding();
            });
        }

        private void OnEnable()
        {
            if (lanDiscovery != null)
            {
                lanDiscovery.OnRoomsUpdated += RefreshLanRooms;
                lanDiscovery.StartListening();
            }
            if (NetworkManagerController.Instance != null)
            {
                NetworkManagerController.Instance.OnRoomCodeReady += HandleRoomCodeReady;
                NetworkManagerController.Instance.OnStatusMessage += HandleStatus;
                NetworkManagerController.Instance.OnErrorMessage += HandleStatus;
            }
            ShowLanding();
        }

        private void OnDisable()
        {
            if (lanDiscovery != null)
            {
                lanDiscovery.OnRoomsUpdated -= RefreshLanRooms;
                lanDiscovery.StopListening();
            }
            if (NetworkManagerController.Instance != null)
            {
                NetworkManagerController.Instance.OnRoomCodeReady -= HandleRoomCodeReady;
                NetworkManagerController.Instance.OnStatusMessage -= HandleStatus;
                NetworkManagerController.Instance.OnErrorMessage -= HandleStatus;
            }
        }

        public void ShowLanding()
        {
            if (landingPanel != null) landingPanel.SetActive(true);
            if (waitingRoomPanel != null) waitingRoomPanel.SetActive(false);
        }

        public void ShowWaitingRoom()
        {
            if (landingPanel != null) landingPanel.SetActive(false);
            if (waitingRoomPanel != null) waitingRoomPanel.SetActive(true);
        }

        public void SetShirtColor(string hexColor)
        {
            _appearance.ShirtColor = hexColor;
            SyncAppearanceIfInRoom();
        }

        public void SetHatStyle(HatStyle style)
        {
            _appearance.HatStyle = style;
            SyncAppearanceIfInRoom();
        }

        public void RefreshWaitingRoom(RoomState room, string localPlayerId)
        {
            _currentRoomCode = room.RoomCode;
            bool isHost = room.HostId == localPlayerId;
            if (roomCodeText != null) roomCodeText.text = room.RoomCode;
            if (playerCountText != null) playerCountText.text = $"{room.Players.Count} / {GameConstants.MaxPlayers} người chơi";

            var eval = RoleBalancer.EvaluateSetup(room.Settings.RoleCounts, Math.Max(GameConstants.MinPlayers, room.Players.Count));
            roleSetupUI?.Refresh(room.Settings, eval, isHost);

            if (addBotButton != null) addBotButton.gameObject.SetActive(isHost && room.Players.Count < GameConstants.MaxPlayers);
            if (startGameButton != null)
            {
                startGameButton.gameObject.SetActive(isHost);
                startGameButton.interactable = room.Players.Count >= GameConstants.MinPlayers &&
                                               (room.Settings.SetupMode == SetupMode.Auto || eval.IsValidToStart);
            }
        }

        private string GetCleanName()
        {
            string raw = playerNameInput != null ? playerNameInput.text.Trim() : "Người Chơi";
            return string.IsNullOrEmpty(raw) ? "Người Chơi" : raw;
        }

        private async void OnHostRelayClicked()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;
            HandleStatus("Đang tạo phòng Unity Relay...");
            string? code = await net.HostWithRelayAsync(GetCleanName(), _appearance);
            if (!string.IsNullOrEmpty(code)) ShowWaitingRoom();
        }

        private async void OnJoinRelayClicked()
        {
            var net = NetworkManagerController.Instance;
            if (net == null || joinCodeInput == null) return;
            string code = joinCodeInput.text.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(code)) { HandleStatus("Vui lòng nhập mã phòng 6 ký tự."); return; }
            HandleStatus($"Đang vào phòng {code}...");
            bool ok = await net.JoinWithRelayAsync(code, GetCleanName(), _appearance);
            if (ok) ShowWaitingRoom();
        }

        private void OnHostLanClicked()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;
            net.HostOnLan(GetCleanName(), _appearance);
            ShowWaitingRoom();
        }

        private void OnJoinLanDirectClicked()
        {
            var net = NetworkManagerController.Instance;
            if (net == null) return;
            string ip = lanIpInput != null && !string.IsNullOrWhiteSpace(lanIpInput.text) ? lanIpInput.text.Trim() : "127.0.0.1";
            if (net.JoinOnLan(ip, 7777, GetCleanName(), _appearance)) ShowWaitingRoom();
        }

        private void RefreshLanRooms(IReadOnlyList<LanRoomBroadcastInfo> rooms)
        {
            if (lanRoomsContainer == null) return;
            for (int i = lanRoomsContainer.childCount - 1; i >= 0; i--)
            {
                Destroy(lanRoomsContainer.GetChild(i).gameObject);
            }

            foreach (var r in rooms)
            {
                var btnGo = new GameObject($"LanRoom_{r.RoomCode}", typeof(RectTransform), typeof(Image), typeof(Button));
                btnGo.transform.SetParent(lanRoomsContainer, false);
                var txtGo = new GameObject("Label", typeof(RectTransform), typeof(TextMeshProUGUI));
                txtGo.transform.SetParent(btnGo.transform, false);
                var tmp = txtGo.GetComponent<TextMeshProUGUI>();
                tmp.fontSize = 14f;
                tmp.text = $"[LAN] #{r.RoomCode} — {r.HostName} ({r.CurrentPlayers}/{r.MaxPlayers})";

                var roomCopy = r;
                btnGo.GetComponent<Button>().onClick.AddListener(() =>
                {
                    if (NetworkManagerController.Instance != null &&
                        NetworkManagerController.Instance.JoinOnLan(roomCopy.HostIp, roomCopy.Port, GetCleanName(), _appearance))
                    {
                        ShowWaitingRoom();
                    }
                });
            }
        }

        private void SyncAppearanceIfInRoom()
        {
            if (GameSessionNetworkBridge.Instance != null && GameSessionNetworkBridge.Instance.IsSpawned)
            {
                GameSessionNetworkBridge.Instance.UpdateAppearanceServerRpc(NetworkAppearancePayload.FromModel(_appearance));
            }
        }

        private void HandleRoomCodeReady(string code, NetworkTransportMode mode)
        {
            _currentRoomCode = code;
            if (roomCodeText != null) roomCodeText.text = code;
            HandleStatus(mode == NetworkTransportMode.Relay ? $"Phòng Relay sẵn sàng: {code}" : $"Phòng LAN sẵn sàng: {code}");
        }

        private void HandleStatus(string msg)
        {
            if (statusText != null) statusText.text = msg;
        }
    }
}
