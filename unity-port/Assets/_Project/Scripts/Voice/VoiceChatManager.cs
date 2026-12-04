using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using UnityEngine;
using Unity.Services.Vivox;
using MaSoi3D.Core;
using MaSoi3D.Networking;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif
#if UNITY_ANDROID
using UnityEngine.Android;
#endif

namespace MaSoi3D.Voice
{
    /// <summary>
    /// Server-authoritative Unity Vivox SDK v16 Voice Chat Manager for Ma Sói 3D.
    /// Enforces MainChannel / WolfChannel / GhostChannel routing, Silencer ForceMute,
    /// Push-to-Talk (V), VAD sensitivity, Self-Mute (M), Deafen, Device selection,
    /// per-player volume/mute, SpeechDetected events, and graceful offline/LAN fallback.
    /// </summary>
    public class VoiceChatManager : MonoBehaviour
    {
        public static VoiceChatManager? Instance { get; private set; }

        public VoiceSettingsModel Settings { get; private set; } = new VoiceSettingsModel();
        public VoiceParticipantRegistry Participants { get; } = new VoiceParticipantRegistry();
        public VoiceHudStatus CurrentHudStatus { get; private set; } = new VoiceHudStatus();
        public bool IsVoiceAvailable { get; private set; }
        public bool IsLoggedIn { get; private set; }

        public event Action<string, bool>? OnPlayerSpeechDetected;
        public event Action<VoiceHudStatus>? OnVoiceHudStatusChanged;
        public event Action<string>? OnVoiceNotice;

        private readonly HashSet<string> _joinedChannels = new HashSet<string>();
        private string _roomCode = string.Empty;
        private string _localPlayerId = string.Empty;
        private VoiceChannelKind _activeTransmitChannel = VoiceChannelKind.None;
        private bool _serverForceMuted;
        private bool _userSelfMuted;
        private bool _isDeafened;
        private bool _pttHeld;
        private bool _localSpeaking;
        private bool _vivoxEventsHooked;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);

            Settings = VoiceSettingsModel.LoadFromPlayerPrefs();
            Participants.OnPlayerSpeechChanged += HandleParticipantSpeechChanged;
        }

        private void Start()
        {
            if (GameSessionNetworkBridge.Instance != null)
            {
                GameSessionNetworkBridge.Instance.OnVoiceRoutingDirectiveReceived += HandleServerRoutingDirective;
            }
            StartCoroutine(RequestMicrophonePermissionCoroutine());
            PublishHudStatus();
        }

        private void Update()
        {
            if (!IsVoiceAvailable || !IsLoggedIn) return;

            if (WasToggleMutePressedThisFrame())
            {
                ToggleSelfMute();
            }

            if (Settings.TransmissionMode == VoiceTransmissionMode.PushToTalk)
            {
                bool held = IsPushToTalkHeld();
                if (held != _pttHeld)
                {
                    _pttHeld = held;
                    RefreshEffectiveInputMute();
                }
            }
        }

        private IEnumerator RequestMicrophonePermissionCoroutine()
        {
#if UNITY_ANDROID
            if (!Permission.HasUserAuthorizedPermission(Permission.Microphone))
            {
                Permission.RequestUserPermission(Permission.Microphone);
                yield return new WaitForSeconds(0.5f);
            }
#endif
            if (!Application.HasUserAuthorization(UserAuthorization.Microphone))
            {
                yield return Application.RequestUserAuthorization(UserAuthorization.Microphone);
            }

            if (!Application.HasUserAuthorization(UserAuthorization.Microphone))
            {
                EmitNotice("Chưa cấp quyền Micro — bạn vẫn có thể nghe và dùng khung Chat.");
            }
        }

        public async Task<bool> InitializeAndLoginAsync(string playerId, string displayName, string roomCode)
        {
            _localPlayerId = playerId;
            _roomCode = (roomCode ?? string.Empty).Trim().ToUpperInvariant();

            if (NetworkManagerController.Instance != null && !NetworkManagerController.Instance.IsOnlineServicesReady)
            {
                SetOfflineFallback("Voice Chat tạm ngắt - Dùng khung Chat");
                return false;
            }

            try
            {
                await VivoxService.Instance.InitializeAsync();
                HookVivoxEvents();

                var options = new LoginOptions
                {
                    DisplayName = string.IsNullOrWhiteSpace(displayName) ? playerId : displayName,
                    PlayerId = playerId,
                    EnableTTS = false
                };
                await VivoxService.Instance.LoginAsync(options);

                IsVoiceAvailable = true;
                IsLoggedIn = true;
                CurrentHudStatus.StatusBannerMessage = string.Empty;

                SetMasterOutputVolume(Settings.MasterOutputVolume);
                await ApplyVadSettingsAsync();
                PublishHudStatus();
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[VoiceChatManager] Vivox unavailable (LAN/Offline): {ex.Message}");
                SetOfflineFallback("Voice Chat tạm ngắt - Dùng khung Chat");
                return false;
            }
        }

        private void HandleServerRoutingDirective(NetworkVoiceRoutingPayload directive)
        {
            _ = ApplyServerRoutingDirectiveAsync(directive);
        }

        public async Task ApplyServerRoutingDirectiveAsync(NetworkVoiceRoutingPayload directive)
        {
            _serverForceMuted = directive.ForceMuted;
            _activeTransmitChannel = directive.TransmitChannel;

            if (!IsVoiceAvailable || !IsLoggedIn || string.IsNullOrEmpty(_roomCode))
            {
                PublishHudStatus();
                return;
            }

            try
            {
                var desiredChannels = new HashSet<string>();
                if (directive.ListenMain || directive.TransmitChannel == VoiceChannelKind.MainChannel)
                    desiredChannels.Add(GetChannelName(VoiceChannelKind.MainChannel));
                if (directive.ListenWolf || directive.TransmitChannel == VoiceChannelKind.WolfChannel)
                    desiredChannels.Add(GetChannelName(VoiceChannelKind.WolfChannel));
                if (directive.ListenGhost || directive.TransmitChannel == VoiceChannelKind.GhostChannel)
                    desiredChannels.Add(GetChannelName(VoiceChannelKind.GhostChannel));

                // Join missing channels
                foreach (var channel in desiredChannels)
                {
                    if (!_joinedChannels.Contains(channel))
                    {
                        await VivoxService.Instance.JoinGroupChannelAsync(channel, ChatCapability.AudioOnly);
                        _joinedChannels.Add(channel);
                    }
                }

                // Leave channels no longer permitted
                foreach (var channel in _joinedChannels.ToList())
                {
                    if (!desiredChannels.Contains(channel))
                    {
                        await VivoxService.Instance.LeaveChannelAsync(channel);
                        _joinedChannels.Remove(channel);
                    }
                }

                // Enforce authoritative transmit channel
                if (_serverForceMuted || directive.TransmitChannel == VoiceChannelKind.None)
                {
                    await VivoxService.Instance.SetChannelTransmissionModeAsync(TransmissionMode.None);
                    VivoxService.Instance.MuteInputDevice();
                }
                else
                {
                    string txChannel = GetChannelName(directive.TransmitChannel);
                    await VivoxService.Instance.SetChannelTransmissionModeAsync(TransmissionMode.Single, txChannel);
                    RefreshEffectiveInputMute();
                }

                PublishHudStatus();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[VoiceChatManager] Routing error: {ex.Message}");
                SetOfflineFallback("Voice Chat tạm ngắt - Dùng khung Chat");
            }
        }

        public void ToggleSelfMute()
        {
            if (_serverForceMuted)
            {
                EmitNotice("Mic đang bị khóa bởi luật chơi (Pháp Sư Câm / Ban Đêm).");
                PublishHudStatus();
                return;
            }
            _userSelfMuted = !_userSelfMuted;
            RefreshEffectiveInputMute();
            PublishHudStatus();
        }

        public void ToggleDeafen()
        {
            _isDeafened = !_isDeafened;
            if (IsVoiceAvailable && IsLoggedIn)
            {
                try
                {
                    if (_isDeafened) VivoxService.Instance.MuteOutputDevice();
                    else VivoxService.Instance.UnmuteOutputDevice();
                }
                catch { /* Ignore */ }
            }
            RefreshEffectiveInputMute();
            PublishHudStatus();
        }

        public void SetTransmissionMode(VoiceTransmissionMode mode)
        {
            Settings.TransmissionMode = mode;
            Settings.SaveToPlayerPrefs();
            _pttHeld = false;
            RefreshEffectiveInputMute();
            PublishHudStatus();
        }

        public async Task SetVadSensitivityAsync(int sensitivity0To100, int noiseFloor0To2000)
        {
            Settings.VadSensitivity = Math.Clamp(sensitivity0To100, 0, 100);
            Settings.VadNoiseFloor = Math.Clamp(noiseFloor0To2000, 0, 2000);
            Settings.SaveToPlayerPrefs();
            await ApplyVadSettingsAsync();
        }

        public async Task ApplyVadSettingsAsync()
        {
            if (!IsVoiceAvailable || !IsLoggedIn) return;
            try
            {
                await VivoxService.Instance.SetVoiceActivityDetectionPropertiesAsync(
                    hangoverTime: 2000,
                    noiseFloor: Settings.VadNoiseFloor,
                    sensitivity: Settings.VadSensitivity);
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[VoiceChatManager] VAD update failed: {ex.Message}");
            }
        }

        public IReadOnlyList<VivoxInputDevice> GetAvailableInputDevices() =>
            IsVoiceAvailable ? VivoxService.Instance.AvailableInputDevices : Array.Empty<VivoxInputDevice>();

        public IReadOnlyList<VivoxOutputDevice> GetAvailableOutputDevices() =>
            IsVoiceAvailable ? VivoxService.Instance.AvailableOutputDevices : Array.Empty<VivoxOutputDevice>();

        public async Task SetInputDeviceAsync(VivoxInputDevice device)
        {
            if (!IsVoiceAvailable || device == null) return;
            try
            {
                await VivoxService.Instance.SetActiveInputDeviceAsync(device);
                Settings.SelectedInputDeviceId = device.DeviceID;
                Settings.SaveToPlayerPrefs();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[VoiceChatManager] SetInputDevice failed: {ex.Message}");
            }
        }

        public async Task SetOutputDeviceAsync(VivoxOutputDevice device)
        {
            if (!IsVoiceAvailable || device == null) return;
            try
            {
                await VivoxService.Instance.SetActiveOutputDeviceAsync(device);
                Settings.SelectedOutputDeviceId = device.DeviceID;
                Settings.SaveToPlayerPrefs();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[VoiceChatManager] SetOutputDevice failed: {ex.Message}");
            }
        }

        public void SetMasterOutputVolume(int percent0To100)
        {
            Settings.MasterOutputVolume = Math.Clamp(percent0To100, 0, 100);
            Settings.SaveToPlayerPrefs();
            if (!IsVoiceAvailable || !IsLoggedIn) return;
            try
            {
                VivoxService.Instance.SetOutputDeviceVolume(
                    VoiceSettingsModel.PercentToVivoxVolume(Settings.MasterOutputVolume));
            }
            catch { /* Ignore */ }
        }

        public void SetPlayerVolume(string playerId, int percent0To100)
        {
            int clamped = Math.Clamp(percent0To100, 0, 100);
            Settings.PerPlayerVolumes[playerId] = clamped;
            Settings.SaveToPlayerPrefs();
            Participants.SetPlayerLocalVolume(playerId, clamped);
        }

        public void SetPlayerLocalMute(string playerId, bool muted)
        {
            if (muted) Settings.LocallyMutedPlayers.Add(playerId);
            else Settings.LocallyMutedPlayers.Remove(playerId);
            Settings.SaveToPlayerPrefs();
            Participants.SetPlayerLocalMute(playerId, muted);
        }

        public async Task LeaveAllAndLogoutAsync()
        {
            Participants.Clear();
            _joinedChannels.Clear();
            if (IsVoiceAvailable && IsLoggedIn)
            {
                try
                {
                    await VivoxService.Instance.LeaveAllChannelsAsync();
                    await VivoxService.Instance.LogoutAsync();
                }
                catch { /* Ignore cleanup errors */ }
            }
            IsLoggedIn = false;
            PublishHudStatus();
        }

        private void RefreshEffectiveInputMute()
        {
            if (!IsVoiceAvailable || !IsLoggedIn) return;

            bool shouldMute = _serverForceMuted ||
                              _userSelfMuted ||
                              _isDeafened ||
                              _activeTransmitChannel == VoiceChannelKind.None ||
                              (Settings.TransmissionMode == VoiceTransmissionMode.PushToTalk && !_pttHeld);

            try
            {
                if (shouldMute) VivoxService.Instance.MuteInputDevice();
                else VivoxService.Instance.UnmuteInputDevice();
            }
            catch { /* Ignore */ }

            PublishHudStatus();
        }

        private void PublishHudStatus()
        {
            MicVisualState micState;
            if (!IsVoiceAvailable || !IsLoggedIn)
            {
                micState = MicVisualState.DisconnectedOffline;
            }
            else if (_serverForceMuted)
            {
                micState = MicVisualState.ForceLockedSilenced;
            }
            else if (_userSelfMuted || _isDeafened || (Settings.TransmissionMode == VoiceTransmissionMode.PushToTalk && !_pttHeld))
            {
                micState = MicVisualState.MutedRed;
            }
            else
            {
                micState = _localSpeaking ? MicVisualState.SpeakingGreen : MicVisualState.IdleReady;
            }

            CurrentHudStatus = new VoiceHudStatus
            {
                ActiveChannel = _activeTransmitChannel,
                ActiveChannelLabel = VoiceHudStatus.GetChannelDisplayLabel(_activeTransmitChannel),
                MicState = micState,
                IsSelfMuted = _userSelfMuted,
                IsForceMuted = _serverForceMuted,
                IsDeafened = _isDeafened,
                IsVoiceAvailable = IsVoiceAvailable && IsLoggedIn,
                StatusBannerMessage = IsVoiceAvailable ? string.Empty : "Voice Chat tạm ngắt - Dùng khung Chat"
            };
            OnVoiceHudStatusChanged?.Invoke(CurrentHudStatus);
        }

        private void SetOfflineFallback(string banner)
        {
            IsVoiceAvailable = false;
            IsLoggedIn = false;
            EmitNotice(banner);
            PublishHudStatus();
        }

        private void EmitNotice(string message) => OnVoiceNotice?.Invoke(message);

        private string GetChannelName(VoiceChannelKind kind) => kind switch
        {
            VoiceChannelKind.MainChannel => $"{_roomCode}_Main",
            VoiceChannelKind.WolfChannel => $"{_roomCode}_Wolf",
            VoiceChannelKind.GhostChannel => $"{_roomCode}_Ghost",
            _ => string.Empty
        };

        private void HookVivoxEvents()
        {
            if (_vivoxEventsHooked) return;
            _vivoxEventsHooked = true;
            VivoxService.Instance.ParticipantAddedToChannel += OnVivoxParticipantAdded;
            VivoxService.Instance.ParticipantRemovedFromChannel += OnVivoxParticipantRemoved;
        }

        private void OnVivoxParticipantAdded(VivoxParticipant participant)
        {
            Participants.RegisterParticipant(participant, Settings);
        }

        private void OnVivoxParticipantRemoved(VivoxParticipant participant)
        {
            Participants.UnregisterParticipant(participant);
        }

        private void HandleParticipantSpeechChanged(string playerId, bool isSpeaking)
        {
            if (playerId == _localPlayerId)
            {
                _localSpeaking = isSpeaking;
                PublishHudStatus();
            }
            OnPlayerSpeechDetected?.Invoke(playerId, isSpeaking);
        }

        private static bool WasToggleMutePressedThisFrame()
        {
#if ENABLE_INPUT_SYSTEM
            return Keyboard.current != null && Keyboard.current.mKey.wasPressedThisFrame;
#else
            return Input.GetKeyDown(KeyCode.M);
#endif
        }

        private static bool IsPushToTalkHeld()
        {
#if ENABLE_INPUT_SYSTEM
            return Keyboard.current != null && Keyboard.current.vKey.isPressed;
#else
            return Input.GetKey(KeyCode.V);
#endif
        }

        private void OnDestroy()
        {
            if (GameSessionNetworkBridge.Instance != null)
            {
                GameSessionNetworkBridge.Instance.OnVoiceRoutingDirectiveReceived -= HandleServerRoutingDirective;
            }
            if (_vivoxEventsHooked)
            {
                VivoxService.Instance.ParticipantAddedToChannel -= OnVivoxParticipantAdded;
                VivoxService.Instance.ParticipantRemovedFromChannel -= OnVivoxParticipantRemoved;
            }
            Participants.OnPlayerSpeechChanged -= HandleParticipantSpeechChanged;
            Participants.Clear();
        }
    }
}
