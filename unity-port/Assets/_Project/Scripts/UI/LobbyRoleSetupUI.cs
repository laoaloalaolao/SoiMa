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
    /// Unity uGUI controller for 15-role Auto/Hybrid/Manual setup, real-time Balance Meter,
    /// 5 Rule Modifiers toggles, and JSON / MS3D short-code Export & Import.
    /// </summary>
    public class LobbyRoleSetupUI : MonoBehaviour
    {
        [Header("Tabs")]
        [SerializeField] private GameObject? rolesTabPanel;
        [SerializeField] private GameObject? rulesTabPanel;
        [SerializeField] private GameObject? configTabPanel;
        [SerializeField] private Button? rolesTabBtn;
        [SerializeField] private Button? rulesTabBtn;
        [SerializeField] private Button? configTabBtn;

        [Header("Balance Meter")]
        [SerializeField] private Slider? balanceSlider;
        [SerializeField] private Image? balanceFillImage;
        [SerializeField] private TMP_Text? balanceWeightText;
        [SerializeField] private TMP_Text? balanceStatusText;
        [SerializeField] private TMP_Text? slotCountText;
        [SerializeField] private TMP_Text? factionSummaryText;
        [SerializeField] private TMP_Text? warningsText;
        [SerializeField] private GameObject? hiddenRoleListNotice;

        [Header("Setup Mode Buttons")]
        [SerializeField] private Button? autoModeBtn;
        [SerializeField] private Button? hybridModeBtn;
        [SerializeField] private Button? manualModeBtn;
        [SerializeField] private GameObject? autoModeGroup;
        [SerializeField] private GameObject? hybridModeGroup;
        [SerializeField] private GameObject? manualModeGroup;

        [Header("Auto & Hybrid Actions")]
        [SerializeField] private Button? basicStyleBtn;
        [SerializeField] private Button? tacticalStyleBtn;
        [SerializeField] private Button? chaosStyleBtn;
        [SerializeField] private Button? presetBasic6Btn;
        [SerializeField] private Button? presetAdvanced9Btn;
        [SerializeField] private Button? presetChaos12Btn;
        [SerializeField] private Button? rerollBtn;
        [SerializeField] private Button? autoFillBtn;

        [Header("Rule Modifiers (5 Toggles)")]
        [SerializeField] private Toggle? toggleBgSelfProtect;
        [SerializeField] private Toggle? toggleWitchSelfSaveNight1;
        [SerializeField] private Toggle? toggleWitchBothPotions;
        [SerializeField] private Toggle? toggleSkImmuneWolf;
        [SerializeField] private Toggle? toggleHideExactRoles;

        [Header("Export / Import")]
        [SerializeField] private TMP_InputField? exportCodeInput;
        [SerializeField] private Button? copyShortCodeBtn;
        [SerializeField] private Button? copyJsonBtn;
        [SerializeField] private TMP_InputField? importInput;
        [SerializeField] private Button? importApplyBtn;
        [SerializeField] private TMP_Text? configFeedbackText;

        private RoomSettings _currentSettings = GameConstants.CreateDefaultSettings();
        private bool _isHost;
        private bool _suppressEvents;

        public event Action<RoomSettings>? OnSettingsChanged;

        private void Awake()
        {
            rolesTabBtn?.onClick.AddListener(() => ShowTab(0));
            rulesTabBtn?.onClick.AddListener(() => ShowTab(1));
            configTabBtn?.onClick.AddListener(() => ShowTab(2));

            autoModeBtn?.onClick.AddListener(() => SetMode(SetupMode.Auto));
            hybridModeBtn?.onClick.AddListener(() => SetMode(SetupMode.Hybrid));
            manualModeBtn?.onClick.AddListener(() => SetMode(SetupMode.Manual));

            basicStyleBtn?.onClick.AddListener(() => SetAutoStyle(AutoStyle.Basic));
            tacticalStyleBtn?.onClick.AddListener(() => SetAutoStyle(AutoStyle.Tactical));
            chaosStyleBtn?.onClick.AddListener(() => SetAutoStyle(AutoStyle.Chaos));

            presetBasic6Btn?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.ApplyPresetServerRpc(PresetId.Basic6));
            presetAdvanced9Btn?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.ApplyPresetServerRpc(PresetId.Advanced9));
            presetChaos12Btn?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.ApplyPresetServerRpc(PresetId.Chaos12));
            rerollBtn?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.RerollRolesServerRpc());
            autoFillBtn?.onClick.AddListener(() => GameSessionNetworkBridge.Instance?.AutoFillHybridServerRpc());

            toggleBgSelfProtect?.onValueChanged.AddListener(v => UpdateRule(r => r.BodyguardCanSelfProtect = v));
            toggleWitchSelfSaveNight1?.onValueChanged.AddListener(v => UpdateRule(r => r.WitchCanSelfSaveNight1 = v));
            toggleWitchBothPotions?.onValueChanged.AddListener(v => UpdateRule(r => r.WitchCanUseBothPotionsSameNight = v));
            toggleSkImmuneWolf?.onValueChanged.AddListener(v => UpdateRule(r => r.SerialKillerImmuneToWolf = v));
            toggleHideExactRoles?.onValueChanged.AddListener(v => UpdateRule(r => r.HideExactRoleList = v));

            copyShortCodeBtn?.onClick.AddListener(CopyShortCode);
            copyJsonBtn?.onClick.AddListener(CopyJson);
            importApplyBtn?.onClick.AddListener(ApplyImport);

            ShowTab(0);
        }

        public void ShowTab(int index)
        {
            if (rolesTabPanel != null) rolesTabPanel.SetActive(index == 0);
            if (rulesTabPanel != null) rulesTabPanel.SetActive(index == 1);
            if (configTabPanel != null) configTabPanel.SetActive(index == 2);
            if (index == 2) RefreshExportField();
        }

        public void Refresh(RoomSettings settings, SetupEvaluation eval, bool isHost)
        {
            _suppressEvents = true;
            _currentSettings = settings.Clone();
            _isHost = isHost;

            // Balance Meter (-10..+10)
            if (balanceSlider != null)
            {
                balanceSlider.minValue = -10f;
                balanceSlider.maxValue = 10f;
                balanceSlider.value = Mathf.Clamp(eval.TotalWeight, -10, 10);
            }

            Color meterColor = eval.TotalWeight < -2
                ? new Color(0.94f, 0.27f, 0.27f)   // Red: Wolf favored
                : eval.TotalWeight > 2
                    ? new Color(0.22f, 0.74f, 0.97f) // Blue: Villager favored
                    : new Color(0.06f, 0.73f, 0.51f); // Green: Balanced

            if (balanceFillImage != null) balanceFillImage.color = meterColor;
            if (balanceWeightText != null)
                balanceWeightText.text = eval.TotalWeight > 0 ? $"+{eval.TotalWeight}" : eval.TotalWeight.ToString();
            if (balanceStatusText != null)
            {
                balanceStatusText.color = meterColor;
                balanceStatusText.text = eval.TotalWeight < -2
                    ? "Lợi thế phe Sói"
                    : eval.TotalWeight > 2 ? "Lợi thế phe Dân" : "Cân bằng";
            }

            if (slotCountText != null) slotCountText.text = $"{eval.TotalSlots} / {eval.TargetPlayers} vai";
            if (factionSummaryText != null)
                factionSummaryText.text = $"Dân: {eval.FactionCounts.Villager} · Sói: {eval.FactionCounts.Werewolf} · Thứ 3: {eval.FactionCounts.Neutral}";
            if (warningsText != null)
            {
                warningsText.gameObject.SetActive(eval.Warnings.Count > 0);
                warningsText.text = string.Join("\n", eval.Warnings);
            }

            bool masked = settings.Rules.HideExactRoleList && !isHost;
            if (hiddenRoleListNotice != null) hiddenRoleListNotice.SetActive(masked);

            if (autoModeGroup != null) autoModeGroup.SetActive(!masked && settings.SetupMode == SetupMode.Auto);
            if (hybridModeGroup != null) hybridModeGroup.SetActive(!masked && settings.SetupMode == SetupMode.Hybrid);
            if (manualModeGroup != null) manualModeGroup.SetActive(!masked && settings.SetupMode == SetupMode.Manual);

            SetToggle(toggleBgSelfProtect, settings.Rules.BodyguardCanSelfProtect, isHost);
            SetToggle(toggleWitchSelfSaveNight1, settings.Rules.WitchCanSelfSaveNight1, isHost);
            SetToggle(toggleWitchBothPotions, settings.Rules.WitchCanUseBothPotionsSameNight, isHost);
            SetToggle(toggleSkImmuneWolf, settings.Rules.SerialKillerImmuneToWolf, isHost);
            SetToggle(toggleHideExactRoles, settings.Rules.HideExactRoleList, isHost);

            RefreshExportField();
            _suppressEvents = false;
        }

        public void CycleRolePin(RoleId roleId)
        {
            if (!_isHost) return;
            var cur = _currentSettings.RolePins.TryGetValue(roleId, out var p) ? p : RolePinState.Pool;
            _currentSettings.RolePins[roleId] = cur switch
            {
                RolePinState.Pool => RolePinState.Pin,
                RolePinState.Pin => RolePinState.Ban,
                _ => RolePinState.Pool
            };
            OnSettingsChanged?.Invoke(_currentSettings);
        }

        public void AdjustManualRoleCount(RoleId roleId, int delta)
        {
            if (!_isHost) return;
            int cur = _currentSettings.RoleCounts.TryGetValue(roleId, out int c) ? c : 0;
            int max = Math.Min(GameConstants.MaxPlayers, RoleRegistry.GetDefinition(roleId).MaxCount);
            _currentSettings.RoleCounts[roleId] = Math.Clamp(cur + delta, 0, max);
            OnSettingsChanged?.Invoke(_currentSettings);
        }

        private void SetMode(SetupMode mode)
        {
            if (!_isHost) return;
            _currentSettings.SetupMode = mode;
            OnSettingsChanged?.Invoke(_currentSettings);
        }

        private void SetAutoStyle(AutoStyle style)
        {
            if (!_isHost) return;
            _currentSettings.AutoStyle = style;
            OnSettingsChanged?.Invoke(_currentSettings);
        }

        private void UpdateRule(Action<RuleModifiers> mutator)
        {
            if (_suppressEvents || !_isHost) return;
            mutator(_currentSettings.Rules);
            OnSettingsChanged?.Invoke(_currentSettings);
        }

        private void RefreshExportField()
        {
            if (exportCodeInput == null) return;
            var exported = RoleBalancer.ExportSetupConfig(_currentSettings);
            exportCodeInput.text = exported.Code;
        }

        private void CopyShortCode()
        {
            var exported = RoleBalancer.ExportSetupConfig(_currentSettings);
            GUIUtility.systemCopyBuffer = exported.Code;
            if (configFeedbackText != null) configFeedbackText.text = "Đã sao chép mã cấu hình MS3D!";
        }

        private void CopyJson()
        {
            var exported = RoleBalancer.ExportSetupConfig(_currentSettings);
            GUIUtility.systemCopyBuffer = exported.Json;
            if (configFeedbackText != null) configFeedbackText.text = "Đã sao chép cấu hình JSON!";
        }

        private void ApplyImport()
        {
            if (!_isHost || importInput == null) return;
            string raw = importInput.text.Trim();
            if (string.IsNullOrEmpty(raw)) return;
            GameSessionNetworkBridge.Instance?.ImportConfigServerRpc(raw);
            if (configFeedbackText != null) configFeedbackText.text = "Đã gửi yêu cầu nạp cấu hình!";
        }

        private static void SetToggle(Toggle? toggle, bool value, bool interactable)
        {
            if (toggle == null) return;
            toggle.SetIsOnWithoutNotify(value);
            toggle.interactable = interactable;
        }
    }
}
