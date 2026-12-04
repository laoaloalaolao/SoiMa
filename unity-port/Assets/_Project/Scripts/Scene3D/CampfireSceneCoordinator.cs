using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using MaSoi3D.Core;
using MaSoi3D.Networking;
using MaSoi3D.Voice;

namespace MaSoi3D.Scene3D
{
    /// <summary>
    /// Coordinates the 3D campfire village, seated player avatars, Vivox speech billboards,
    /// Lovers tether, Hunter shot beam, and night sleep camera transitions.
    /// </summary>
    public class CampfireSceneCoordinator : MonoBehaviour
    {
        [SerializeField] private CampfireVillageBuilder? villageBuilder;
        [SerializeField] private SceneEffects3DController? effectsController;
        [SerializeField] private CampfireCameraAndRaycaster? cameraAndRaycaster;
        [SerializeField] private Transform? avatarContainer;

        private readonly Dictionary<string, PlayerAvatar3DController> _avatars =
            new Dictionary<string, PlayerAvatar3DController>();
        private readonly HashSet<string> _selectedTargetIds = new HashSet<string>();

        private string _localPlayerId = string.Empty;
        private RoomState? _lastRoom;
        private PrivatePlayerState? _lastPrivate;

        public event Action<string>? OnAvatarSelected;

        private void OnEnable()
        {
            if (cameraAndRaycaster != null)
            {
                cameraAndRaycaster.OnPlayerAvatarClicked += HandleAvatarClicked;
            }
            if (VoiceChatManager.Instance != null)
            {
                VoiceChatManager.Instance.OnPlayerSpeechDetected += HandlePlayerSpeechDetected;
            }
            if (GameSessionNetworkBridge.Instance != null)
            {
                GameSessionNetworkBridge.Instance.OnHunterShotEffectReceived += HandleHunterShotEffect;
            }
        }

        private void OnDisable()
        {
            if (cameraAndRaycaster != null)
            {
                cameraAndRaycaster.OnPlayerAvatarClicked -= HandleAvatarClicked;
            }
            if (VoiceChatManager.Instance != null)
            {
                VoiceChatManager.Instance.OnPlayerSpeechDetected -= HandlePlayerSpeechDetected;
            }
            if (GameSessionNetworkBridge.Instance != null)
            {
                GameSessionNetworkBridge.Instance.OnHunterShotEffectReceived -= HandleHunterShotEffect;
            }
        }

        public void SetLocalPlayerId(string playerId) => _localPlayerId = playerId;

        public void SetSelectedTargets(IEnumerable<string> targetIds)
        {
            _selectedTargetIds.Clear();
            foreach (var id in targetIds) _selectedTargetIds.Add(id);
            RefreshHighlights();
        }

        public void SyncRoomState(RoomState room, PrivatePlayerState? privateState)
        {
            _lastRoom = room;
            _lastPrivate = privateState;

            bool isNight = GameConstants.IsNightPhase(room.Phase);
            villageBuilder?.SetNightMode(isNight);

            var activeIds = new HashSet<string>(room.Players.Select(p => p.Id));
            foreach (var oldId in _avatars.Keys.Where(id => !activeIds.Contains(id)).ToList())
            {
                if (_avatars[oldId] != null) Destroy(_avatars[oldId].gameObject);
                _avatars.Remove(oldId);
            }

            var sorted = room.Players.OrderBy(p => p.SeatIndex).ToList();
            int total = Math.Max(1, sorted.Count);

            for (int i = 0; i < sorted.Count; i++)
            {
                var p = sorted[i];
                var (pos, rot) = CampfireVillageBuilder.ComputeSeatTransform(i, total);

                if (!_avatars.TryGetValue(p.Id, out var ctrl) || ctrl == null)
                {
                    var go = new GameObject($"Avatar_{p.Name}_{p.Id}");
                    if (avatarContainer != null) go.transform.SetParent(avatarContainer, false);
                    ctrl = go.AddComponent<PlayerAvatar3DController>();
                    ctrl.Initialize(p);
                    _avatars[p.Id] = ctrl;
                }

                ctrl.transform.SetPositionAndRotation(pos, rot);
                ctrl.UpdateAppearance(p.Appearance);
                ctrl.SetAlive(p.IsAlive);
                ctrl.SetSilenced(!isNight && p.IsAlive && room.SilencedPlayerId == p.Id);

                int votes = room.DayVotes.Values.Count(v => v == p.Id);
                string? revealedRole = (room.Phase == GamePhase.GameOver || (!p.IsAlive && room.Settings.RevealRoleOnDeath)) && p.Role.HasValue
                    ? RoleRegistry.GetDefinition(p.Role.Value).DisplayName
                    : null;
                bool isWolfAlly = privateState?.EffectiveFaction == Faction.Werewolf &&
                                  (p.Id == _localPlayerId || (privateState.WerewolfTeammateIds?.Contains(p.Id) ?? false));
                bool isLover = !string.IsNullOrEmpty(privateState?.LoverId) &&
                               (p.Id == privateState!.LoverId || p.Id == _localPlayerId);

                ctrl.SetMetadata(p.Name, p.IsHost, p.IsBot, votes, revealedRole, isWolfAlly, isLover);
            }

            // Sleep camera when night & local player is alive & not active
            var me = room.Players.FirstOrDefault(p => p.Id == _localPlayerId);
            bool isSleeping = isNight && me != null && me.IsAlive && !(privateState?.NightPrompt?.Active ?? false);
            Vector3 mySeatPos = _avatars.TryGetValue(_localPlayerId, out var myAvatar) ? myAvatar.transform.position : Vector3.zero;
            cameraAndRaycaster?.SetSleeping(isSleeping, mySeatPos);

            // Lovers tether (strictly visible only to the 2 Lovers)
            if (effectsController != null)
            {
                if (!string.IsNullOrEmpty(privateState?.LoverId) &&
                    _avatars.TryGetValue(_localPlayerId, out var a1) &&
                    _avatars.TryGetValue(privateState!.LoverId!, out var a2))
                {
                    effectsController.UpdateLoversTether(a1.transform.position, a2.transform.position);
                }
                else
                {
                    effectsController.UpdateLoversTether(null, null);
                }
            }

            RefreshHighlights();
        }

        private void RefreshHighlights()
        {
            if (_lastRoom == null) return;
            foreach (var kv in _avatars)
            {
                bool isSelected = _selectedTargetIds.Contains(kv.Key);
                bool isMe = kv.Key == _localPlayerId;
                bool isTargetable = kv.Value.IsAlive && (_lastRoom.Phase == GamePhase.DayVoting ||
                                                         (_lastRoom.Phase == GamePhase.HunterShot && (_lastPrivate?.CanHunterShoot ?? false)) ||
                                                         (GameConstants.IsNightPhase(_lastRoom.Phase) && (_lastPrivate?.NightPrompt?.Active ?? false)));
                kv.Value.SetHighlight(isSelected, isTargetable, isMe);
            }
        }

        private void HandleAvatarClicked(string playerId) => OnAvatarSelected?.Invoke(playerId);

        private void HandlePlayerSpeechDetected(string playerId, bool isSpeaking)
        {
            if (_avatars.TryGetValue(playerId, out var avatar) && avatar != null)
            {
                avatar.SetSpeaking(isSpeaking);
            }
        }

        private void HandleHunterShotEffect(NetworkHunterShotPayload payload)
        {
            if (effectsController == null) return;
            string hunterId = payload.HunterId.ToString();
            string targetId = payload.TargetId.ToString();
            if (_avatars.TryGetValue(hunterId, out var h) && _avatars.TryGetValue(targetId, out var t))
            {
                effectsController.PlayHunterShot(h.transform.position, t.transform.position);
            }
        }
    }
}
