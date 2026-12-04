using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.UI;
using TMPro;
using Unity.Services.Vivox;
using MaSoi3D.Voice;

namespace MaSoi3D.UI
{
    /// <summary>
    /// Always-visible Voice HUD corner widget ([Cả Làng]/[Bầy Sói]/[Hồn Ma] + Speaking/Muted/Locked status)
    /// and full Voice Settings panel (PTT V / VAD slider, Input/Output devices, Master volume, per-player Mute & Volume).
    /// </summary>
    public class VoiceSettingsUI : MonoBehaviour
    {
        [Header("HUD Corner Widget")]
        [SerializeField] private TMP_Text? channelBadgeText;
        [SerializeField] private Image? micStatusIcon;
        [SerializeField] private TMP_Text? micStatusText;
        [SerializeField] private TMP_Text? offlineBannerText;
        [SerializeField] private Button? hudMuteButton;
        [SerializeField] private Button? hudDeafenButton;
        [SerializeField] private Button? hudOpenSettingsButton;

        [Header("Voice Settings Modal")]
        [SerializeField] private GameObject? settingsPanelRoot;
        [SerializeField] private Button? closeSettingsButton;
        [SerializeField] private Toggle? pttModeToggle;
        [SerializeField] private Toggle? vadModeToggle;
        [SerializeField] private Slider? vadSensitivitySlider;
        [SerializeField] private Slider? vadNoiseFloorSlider;
        [SerializeField] private TMP_Text? vadValueText;
        [SerializeField] private TMP_Dropdown? inputDeviceDropdown;
        [SerializeField] private TMP_Dropdown? outputDeviceDropdown;
        [SerializeField] private Button? refreshDevicesButton;
        [SerializeField] private Slider? masterVolumeSlider;
        [SerializeField] private TMP_Text? masterVolumeText;
        [SerializeField] private Transform? participantListContainer;

        private readonly List<VivoxInputDevice> _inputDevices = new List<VivoxInputDevice>();
        private readonly List<VivoxOutputDevice> _outputDevices = new List<VivoxOutputDevice>();
        private bool _suppressUi;

        private void Awake()
        {
            hudMuteButton?.onClick.AddListener(() => VoiceChatManager.Instance?.ToggleSelfMute());
            hudDeafenButton?.onClick.AddListener(() => VoiceChatManager.Instance?.ToggleDeafen());
            hudOpenSettingsButton?.onClick.AddListener(() => SetSettingsPanelVisible(true));
            closeSettingsButton?.onClick.AddListener(() => SetSettingsPanelVisible(false));
            refreshDevicesButton?.onClick.AddListener(RefreshDeviceDropdowns);

            pttModeToggle?.onValueChanged.AddListener(isOn =>
            {
                if (_suppressUi || !isOn) return;
                VoiceChatManager.Instance?.SetTransmissionMode(VoiceTransmissionMode.PushToTalk);
            });
            vadModeToggle?.onValueChanged.AddListener(isOn =>
            {
                if (_suppressUi || !isOn) return;
                VoiceChatManager.Instance?.SetTransmissionMode(VoiceTransmissionMode.VoiceActivation);
            });

            vadSensitivitySlider?.onValueChanged.AddListener(_ => OnVadSlidersChanged());
            vadNoiseFloorSlider?.onValueChanged.AddListener(_ => OnVadSlidersChanged());
            masterVolumeSlider?.onValueChanged.AddListener(val =>
            {
                if (_suppressUi) return;
                int pct = Mathf.RoundToInt(val);
                if (masterVolumeText != null) masterVolumeText.text = $"{pct}%";
                VoiceChatManager.Instance?.SetMasterOutputVolume(pct);
            });

            inputDeviceDropdown?.onValueChanged.AddListener(idx =>
            {
                if (_suppressUi || idx < 0 || idx >= _inputDevices.Count) return;
                _ = VoiceChatManager.Instance?.SetInputDeviceAsync(_inputDevices[idx]);
            });
            outputDeviceDropdown?.onValueChanged.AddListener(idx =>
            {
                if (_suppressUi || idx < 0 || idx >= _outputDevices.Count) return;
                _ = VoiceChatManager.Instance?.SetOutputDeviceAsync(_outputDevices[idx]);
            });

            SetSettingsPanelVisible(false);
        }

        private void OnEnable()
        {
            var mgr = VoiceChatManager.Instance;
            if (mgr == null) return;
            mgr.OnVoiceHudStatusChanged += HandleHudStatusChanged;
            mgr.OnVoiceNotice += HandleVoiceNotice;
            mgr.Participants.OnParticipantsChanged += HandleParticipantsChanged;
            SyncSettingsControls();
            HandleHudStatusChanged(mgr.CurrentHudStatus);
            HandleParticipantsChanged(mgr.Participants.GetSnapshot());
        }

        private void OnDisable()
        {
            var mgr = VoiceChatManager.Instance;
            if (mgr == null) return;
            mgr.OnVoiceHudStatusChanged -= HandleHudStatusChanged;
            mgr.OnVoiceNotice -= HandleVoiceNotice;
            mgr.Participants.OnParticipantsChanged -= HandleParticipantsChanged;
        }

        public void SetSettingsPanelVisible(bool visible)
        {
            if (settingsPanelRoot != null) settingsPanelRoot.SetActive(visible);
            if (visible)
            {
                SyncSettingsControls();
                RefreshDeviceDropdowns();
            }
        }

        private void SyncSettingsControls()
        {
            var mgr = VoiceChatManager.Instance;
            if (mgr == null) return;
            _suppressUi = true;
            var s = mgr.Settings;

            if (pttModeToggle != null) pttModeToggle.isOn = s.TransmissionMode == VoiceTransmissionMode.PushToTalk;
            if (vadModeToggle != null) vadModeToggle.isOn = s.TransmissionMode == VoiceTransmissionMode.VoiceActivation;
            if (vadSensitivitySlider != null) { vadSensitivitySlider.minValue = 0; vadSensitivitySlider.maxValue = 100; vadSensitivitySlider.value = s.VadSensitivity; }
            if (vadNoiseFloorSlider != null) { vadNoiseFloorSlider.minValue = 0; vadNoiseFloorSlider.maxValue = 2000; vadNoiseFloorSlider.value = s.VadNoiseFloor; }
            if (vadValueText != null) vadValueText.text = $"Độ nhạy: {s.VadSensitivity}% · Ngưỡng ồn: {s.VadNoiseFloor}";
            if (masterVolumeSlider != null) { masterVolumeSlider.minValue = 0; masterVolumeSlider.maxValue = 100; masterVolumeSlider.value = s.MasterOutputVolume; }
            if (masterVolumeText != null) masterVolumeText.text = $"{s.MasterOutputVolume}%";
            _suppressUi = false;
        }

        private void RefreshDeviceDropdowns()
        {
            var mgr = VoiceChatManager.Instance;
            if (mgr == null) return;

            _suppressUi = true;
            _inputDevices.Clear();
            _inputDevices.AddRange(mgr.GetAvailableInputDevices());
            if (inputDeviceDropdown != null)
            {
                inputDeviceDropdown.ClearOptions();
                inputDeviceDropdown.AddOptions(_inputDevices.Count > 0
                    ? _inputDevices.Select(d => d.DeviceName).ToList()
                    : new List<string> { "Mặc định hệ thống" });
            }

            _outputDevices.Clear();
            _outputDevices.AddRange(mgr.GetAvailableOutputDevices());
            if (outputDeviceDropdown != null)
            {
                outputDeviceDropdown.ClearOptions();
                outputDeviceDropdown.AddOptions(_outputDevices.Count > 0
                    ? _outputDevices.Select(d => d.DeviceName).ToList()
                    : new List<string> { "Mặc định hệ thống" });
            }
            _suppressUi = false;
        }

        private void OnVadSlidersChanged()
        {
            if (_suppressUi) return;
            int sens = vadSensitivitySlider != null ? Mathf.RoundToInt(vadSensitivitySlider.value) : 50;
            int floor = vadNoiseFloorSlider != null ? Mathf.RoundToInt(vadNoiseFloorSlider.value) : 570;
            if (vadValueText != null) vadValueText.text = $"Độ nhạy: {sens}% · Ngưỡng ồn: {floor}";
            _ = VoiceChatManager.Instance?.SetVadSensitivityAsync(sens, floor);
        }

        private void HandleHudStatusChanged(VoiceHudStatus status)
        {
            if (channelBadgeText != null) channelBadgeText.text = status.ActiveChannelLabel;
            if (offlineBannerText != null)
            {
                offlineBannerText.gameObject.SetActive(!string.IsNullOrEmpty(status.StatusBannerMessage));
                offlineBannerText.text = status.StatusBannerMessage;
            }

            Color stateColor;
            string label;
            switch (status.MicState)
            {
                case MicVisualState.SpeakingGreen:
                    stateColor = new Color(0.13f, 0.77f, 0.37f);
                    label = "Đang nói";
                    break;
                case MicVisualState.IdleReady:
                    stateColor = new Color(0.88f, 0.91f, 0.94f);
                    label = "Mic sẵn sàng";
                    break;
                case MicVisualState.ForceLockedSilenced:
                    stateColor = new Color(0.08f, 0.72f, 0.65f);
                    label = "🔒 Bị khóa miệng";
                    break;
                case MicVisualState.DisconnectedOffline:
                    stateColor = new Color(0.58f, 0.64f, 0.72f);
                    label = "Tạm ngắt";
                    break;
                default:
                    stateColor = new Color(0.94f, 0.27f, 0.27f);
                    label = status.IsDeafened ? "Đã tắt loa" : "Đã tắt mic (M)";
                    break;
            }

            if (micStatusIcon != null) micStatusIcon.color = stateColor;
            if (micStatusText != null)
            {
                micStatusText.color = stateColor;
                micStatusText.text = label;
            }
        }

        private void HandleVoiceNotice(string notice)
        {
            if (offlineBannerText != null)
            {
                offlineBannerText.gameObject.SetActive(true);
                offlineBannerText.text = notice;
            }
        }

        private void HandleParticipantsChanged(IReadOnlyList<VoiceParticipantView> participants)
        {
            if (participantListContainer == null) return;
            for (int i = participantListContainer.childCount - 1; i >= 0; i--)
            {
                Destroy(participantListContainer.GetChild(i).gameObject);
            }

            foreach (var p in participants)
            {
                var row = new GameObject($"VoiceRow_{p.PlayerId}", typeof(RectTransform), typeof(HorizontalLayoutGroup));
                row.transform.SetParent(participantListContainer, false);
                var textGo = new GameObject("Name", typeof(RectTransform), typeof(TextMeshProUGUI));
                textGo.transform.SetParent(row.transform, false);
                var tmp = textGo.GetComponent<TextMeshProUGUI>();
                tmp.fontSize = 14f;
                tmp.color = p.IsSpeaking ? new Color(0.13f, 0.77f, 0.37f) : Color.white;
                tmp.text = $"{(p.IsSpeaking ? "🔊 " : "")}{p.DisplayName} ({p.LocalVolumePercent}%){(p.IsLocallyMuted ? " [Muted]" : "")}";
            }
        }
    }
}
