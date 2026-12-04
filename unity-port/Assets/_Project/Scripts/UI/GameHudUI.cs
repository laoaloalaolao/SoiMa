using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
using MaSoi3D.Core;
using MaSoi3D.Networking;
using MaSoi3D.Scene3D;

namespace MaSoi3D.UI
{
    /// <summary>
    /// In-game HUD managing phase banner, countdown, secret role peek, 15-role action docks,
    /// Hunter 15s shot prompt, Chat panel with Silencer lock, and GameOver summary.
    /// </summary>
    public class GameHudUI : MonoBehaviour
    {
        [Header("Top Bar")]
        [SerializeField] private TMP_Text? phaseTitleText;
        [SerializeField] private TMP_Text? countdownText;
        [SerializeField] private TMP_Text? rolePeekText;
        [SerializeField] private Button? rolePeekToggleButton;

        [Header("Action Dock")]
        [SerializeField] private TMP_Text? actionInstructionText;
        [SerializeField] private Button? primaryConfirmButton;
        [SerializeField] private Button? secondarySkipButton;
        [SerializeField] private TMP_Text? primaryConfirmLabel;

        [Header("Chat")]
        [SerializeField] private TMP_InputField? chatInput;
        [SerializeField] private Button? chatSendButton;
        [SerializeField] private TMP_Text? chatLogText;
        [SerializeField] private TMP_Text? chatLockNoticeText;

        [Header("Scene Link")]
        [SerializeField] private CampfireSceneCoordinator? sceneCoordinator;

        private readonly List<string> _selectedTargets = new List<string>();
        private readonly List<string> _chatLines = new List<string>();
        private RoomState? _room;
        private PrivatePlayerState? _privateState;
        private bool _roleVisible;

        private void Awake()
        {
            rolePeekToggleButton?.onClick.AddListener(() =>
            {
                _roleVisible = !_roleVisible;
                RefreshRolePeek();
            });
            primaryConfirmButton?.onClick.AddListener(OnPrimaryConfirmClicked);
            secondarySkipButton?.onClick.AddListener(OnSecondarySkipClicked);
            chatSendButton?.onClick.AddListener(OnSendChatClicked);
        }

        private void OnEnable()
        {
            if (sceneCoordinator != null) sceneCoordinator.OnAvatarSelected += HandleAvatarSelected;
            if (GameSessionNetworkBridge.Instance != null)
            {
                GameSessionNetworkBridge.Instance.OnChatMessageReceived += HandleChatMessage;
                GameSessionNetworkBridge.Instance.OnSystemMessageReceived += HandleSystemMessage;
            }
        }

        private void OnDisable()
        {
            if (sceneCoordinator != null) sceneCoordinator.OnAvatarSelected -= HandleAvatarSelected;
            if (GameSessionNetworkBridge.Instance != null)
            {
                GameSessionNetworkBridge.Instance.OnChatMessageReceived -= HandleChatMessage;
                GameSessionNetworkBridge.Instance.OnSystemMessageReceived -= HandleSystemMessage;
            }
        }

        public void RefreshState(RoomState room, PrivatePlayerState? privateState)
        {
            if (_room == null || _room.Phase != room.Phase)
            {
                _selectedTargets.Clear();
                sceneCoordinator?.SetSelectedTargets(_selectedTargets);
            }

            _room = room;
            _privateState = privateState;

            if (phaseTitleText != null) phaseTitleText.text = $"Ngày {room.DayNumber} — {room.Phase}";
            if (countdownText != null) countdownText.text = $"{Mathf.CeilToInt(Mathf.Max(0f, room.PhaseRemainingSec))}s";

            RefreshRolePeek();
            RefreshActionDock();
            RefreshChatLock();
        }

        private void HandleAvatarSelected(string playerId)
        {
            int maxSelect = _privateState?.NightPrompt?.MaxTargets ?? 1;
            if (_selectedTargets.Contains(playerId))
            {
                _selectedTargets.Remove(playerId);
            }
            else
            {
                if (maxSelect <= 1) _selectedTargets.Clear();
                else if (_selectedTargets.Count >= maxSelect) _selectedTargets.RemoveAt(0);
                _selectedTargets.Add(playerId);
            }
            sceneCoordinator?.SetSelectedTargets(_selectedTargets);
            RefreshActionDock();
        }

        private void RefreshRolePeek()
        {
            if (rolePeekText == null) return;
            if (!_roleVisible || _privateState?.Role == null)
            {
                rolePeekText.text = "Vai trò: [Ẩn]";
                return;
            }
            string name = RoleRegistry.GetDefinition(_privateState.Role.Value).DisplayName;
            string extra = _privateState.TurnedWerewolf ? " (Đã hóa Sói)" : string.Empty;
            if (!string.IsNullOrEmpty(_privateState.LoverName)) extra += $" · 💘 {_privateState.LoverName}";
            rolePeekText.text = $"{name}{extra}";
        }

        private void RefreshActionDock()
        {
            if (_room == null || actionInstructionText == null) return;

            if (_room.Phase == GamePhase.HunterShot && (_privateState?.CanHunterShoot ?? false))
            {
                actionInstructionText.text = "THỢ SĂN: Click 1 nhân vật 3D để bắn phát súng cuối cùng (15s)!";
                if (primaryConfirmLabel != null) primaryConfirmLabel.text = "Bắn hạ";
                return;
            }

            if (_room.Phase == GamePhase.DayVoting)
            {
                actionInstructionText.text = "BỎ PHIẾU TREO CỔ: Click vào nhân vật 3D để bỏ phiếu.";
                if (primaryConfirmLabel != null) primaryConfirmLabel.text = "Treo cổ";
                return;
            }

            if (_privateState?.NightPrompt?.Active == true)
            {
                actionInstructionText.text = $"Hành động đêm ({_privateState.NightPrompt.Role}) — Chọn mục tiêu 3D và xác nhận.";
                if (primaryConfirmLabel != null) primaryConfirmLabel.text = "Xác nhận";
                return;
            }

            actionInstructionText.text = GameConstants.IsNightPhase(_room.Phase)
                ? "Màn đêm buông xuống... Đang chờ các vai trò hành động."
                : "Thảo luận tìm ra Ma Sói trong ngôi làng!";
        }

        private void RefreshChatLock()
        {
            bool locked = _privateState?.IsSilenced == true && _room != null && !GameConstants.IsNightPhase(_room.Phase);
            if (chatInput != null) chatInput.interactable = !locked;
            if (chatSendButton != null) chatSendButton.interactable = !locked;
            if (chatLockNoticeText != null)
            {
                chatLockNoticeText.gameObject.SetActive(locked);
                chatLockNoticeText.text = "🔇 Bạn bị Pháp Sư Câm yểm bùa, không thể chat hôm nay.";
            }
        }

        private void OnPrimaryConfirmClicked()
        {
            var bridge = GameSessionNetworkBridge.Instance;
            if (bridge == null || _room == null) return;
            string t1 = _selectedTargets.Count > 0 ? _selectedTargets[0] : string.Empty;
            string t2 = _selectedTargets.Count > 1 ? _selectedTargets[1] : string.Empty;

            switch (_room.Phase)
            {
                case GamePhase.NightCupid:
                    if (!string.IsNullOrEmpty(t1) && !string.IsNullOrEmpty(t2)) bridge.SubmitCupidLinkServerRpc(t1, t2);
                    break;
                case GamePhase.NightBodyguard:
                    if (!string.IsNullOrEmpty(t1)) bridge.SubmitBodyguardServerRpc(t1);
                    break;
                case GamePhase.NightSilencer:
                    if (!string.IsNullOrEmpty(t1)) bridge.SubmitSilencerServerRpc(t1);
                    break;
                case GamePhase.NightWerewolf:
                    if (!string.IsNullOrEmpty(t1)) bridge.SubmitWerewolfVoteServerRpc(t1, t2);
                    break;
                case GamePhase.NightAlphaWolf:
                    bridge.SubmitAlphaCurseServerRpc(true, _privateState?.NightPrompt?.AlphaTargetId ?? t1);
                    break;
                case GamePhase.NightWitch:
                    bridge.SubmitWitchActionServerRpc(false, string.Empty, t1);
                    break;
                case GamePhase.NightSerialKiller:
                    if (!string.IsNullOrEmpty(t1)) bridge.SubmitSerialKillerServerRpc(t1);
                    break;
                case GamePhase.NightSeer:
                    if (!string.IsNullOrEmpty(t1)) bridge.SubmitSeerInspectServerRpc(t1);
                    break;
                case GamePhase.HunterShot:
                    bridge.SubmitHunterShotServerRpc(t1);
                    break;
                case GamePhase.DayVoting:
                    if (!string.IsNullOrEmpty(t1)) bridge.SubmitDayVoteServerRpc(t1);
                    break;
            }
        }

        private void OnSecondarySkipClicked()
        {
            var bridge = GameSessionNetworkBridge.Instance;
            if (bridge == null || _room == null) return;

            if (_room.Phase == GamePhase.DayDiscussion) bridge.SkipDiscussionServerRpc();
            else if (_room.Phase == GamePhase.DayVoting) bridge.SubmitDayVoteServerRpc("SKIP");
            else if (_room.Phase == GamePhase.HunterShot) bridge.SubmitHunterShotServerRpc(string.Empty);
            else if (_room.Phase == GamePhase.NightAlphaWolf) bridge.SubmitAlphaCurseServerRpc(false, string.Empty);
            else if (_room.Phase == GamePhase.NightWitch) bridge.SubmitWitchActionServerRpc(false, string.Empty, string.Empty);
        }

        private void OnSendChatClicked()
        {
            if (chatInput == null || string.IsNullOrWhiteSpace(chatInput.text)) return;
            var bridge = GameSessionNetworkBridge.Instance;
            if (bridge == null) return;

            var channel = _room != null && GameConstants.IsNightPhase(_room.Phase) && _privateState?.EffectiveFaction == Faction.Werewolf
                ? ChatChannelKind.Werewolf
                : ChatChannelKind.Public;

            bridge.SendChatServerRpc(channel, chatInput.text.Trim());
            chatInput.text = string.Empty;
        }

        private void HandleChatMessage(NetworkChatPayload msg) =>
            AppendChat($"[{msg.SenderName}]: {msg.Text}");

        private void HandleSystemMessage(string text) =>
            AppendChat($"[Quản Trò]: {text}");

        private void AppendChat(string line)
        {
            _chatLines.Add(line);
            if (_chatLines.Count > 50) _chatLines.RemoveAt(0);
            if (chatLogText != null) chatLogText.text = string.Join("\n", _chatLines);
        }
    }
}
