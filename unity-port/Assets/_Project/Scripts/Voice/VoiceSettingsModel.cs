using System;
using System.Collections.Generic;
using UnityEngine;
using MaSoi3D.Core;

namespace MaSoi3D.Voice
{
    public enum VoiceTransmissionMode
    {
        PushToTalk,
        VoiceActivation
    }

    public enum MicVisualState
    {
        SpeakingGreen,
        IdleReady,
        MutedRed,
        ForceLockedSilenced,
        DisconnectedOffline
    }

    [Serializable]
    public class VoiceHudStatus
    {
        public const string ChannelLabelVillage = "[Cả Làng]";
        public const string ChannelLabelWolves = "[Bầy Sói]";
        public const string ChannelLabelGhost = "[Hồn Ma]";
        public const string ChannelLabelMuted = "[Tắt tiếng]";

        public VoiceChannelKind ActiveChannel = VoiceChannelKind.None;
        public string ActiveChannelLabel = ChannelLabelMuted;
        public MicVisualState MicState = MicVisualState.MutedRed;
        public bool IsSelfMuted;
        public bool IsForceMuted;
        public bool IsDeafened;
        public bool IsVoiceAvailable;
        public string StatusBannerMessage = string.Empty;

        public static string GetChannelDisplayLabel(VoiceChannelKind channel)
        {
            if (channel == VoiceChannelKind.None)
            {
                return ChannelLabelMuted;
            }

            string channelName = channel.ToString();

            if (channelName.IndexOf("Wolf", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Wolv", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return ChannelLabelWolves;
            }

            if (channelName.IndexOf("Ghost", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Dead", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Spirit", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Spectator", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return ChannelLabelGhost;
            }

            if (channelName.IndexOf("Village", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Public", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Town", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("All", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Day", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Global", StringComparison.OrdinalIgnoreCase) >= 0 ||
                channelName.IndexOf("Lobby", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return ChannelLabelVillage;
            }

            return ChannelLabelMuted;
        }
    }

    [Serializable]
    public class VoiceSettingsModel
    {
        private const string PlayerPrefsKey = "MaSoi3D.Voice.Settings.v1";
        private const string DefaultPushToTalkKey = "V";
        private const string DefaultToggleMuteKey = "M";
        private const int VivoxMinDb = -50;
        private const int VivoxMaxDb = 20;

        public VoiceTransmissionMode TransmissionMode = VoiceTransmissionMode.PushToTalk;
        public string PushToTalkKeyName = DefaultPushToTalkKey;
        public string ToggleMuteKeyName = DefaultToggleMuteKey;
        public int VadSensitivity = 50;
        public int VadNoiseFloor = 570;
        public int MasterOutputVolume = 80;
        public int InputGain = 75;
        public string SelectedInputDeviceId = string.Empty;
        public string SelectedOutputDeviceId = string.Empty;
        public Dictionary<string, int> PerPlayerVolumes = new Dictionary<string, int>();
        public HashSet<string> LocallyMutedPlayers = new HashSet<string>();

        [Serializable]
        private struct PlayerVolumeEntry
        {
            public string PlayerId;
            public int Volume;
        }

        [Serializable]
        private class SerializedVoiceSettings
        {
            public int TransmissionMode;
            public string PushToTalkKeyName;
            public string ToggleMuteKeyName;
            public int VadSensitivity;
            public int VadNoiseFloor;
            public int MasterOutputVolume;
            public int InputGain;
            public string SelectedInputDeviceId;
            public string SelectedOutputDeviceId;
            public List<PlayerVolumeEntry> PerPlayerVolumes = new List<PlayerVolumeEntry>();
            public List<string> LocallyMutedPlayers = new List<string>();
        }

        public void ClampAll()
        {
            if (!Enum.IsDefined(typeof(VoiceTransmissionMode), TransmissionMode))
            {
                TransmissionMode = VoiceTransmissionMode.PushToTalk;
            }

            PushToTalkKeyName = string.IsNullOrWhiteSpace(PushToTalkKeyName)
                ? DefaultPushToTalkKey
                : PushToTalkKeyName.Trim();

            ToggleMuteKeyName = string.IsNullOrWhiteSpace(ToggleMuteKeyName)
                ? DefaultToggleMuteKey
                : ToggleMuteKeyName.Trim();

            VadSensitivity = Mathf.Clamp(VadSensitivity, 0, 100);
            VadNoiseFloor = Mathf.Clamp(VadNoiseFloor, 0, 2000);
            MasterOutputVolume = Mathf.Clamp(MasterOutputVolume, 0, 100);
            InputGain = Mathf.Clamp(InputGain, 0, 100);

            SelectedInputDeviceId = SelectedInputDeviceId ?? string.Empty;
            SelectedOutputDeviceId = SelectedOutputDeviceId ?? string.Empty;

            if (PerPlayerVolumes == null)
            {
                PerPlayerVolumes = new Dictionary<string, int>();
            }
            else
            {
                var sanitizedVolumes = new Dictionary<string, int>(PerPlayerVolumes.Count);
                foreach (KeyValuePair<string, int> entry in PerPlayerVolumes)
                {
                    if (string.IsNullOrWhiteSpace(entry.Key))
                    {
                        continue;
                    }

                    sanitizedVolumes[entry.Key.Trim()] = Mathf.Clamp(entry.Value, 0, 100);
                }

                PerPlayerVolumes = sanitizedVolumes;
            }

            if (LocallyMutedPlayers == null)
            {
                LocallyMutedPlayers = new HashSet<string>();
            }
            else
            {
                var sanitizedMutes = new HashSet<string>();
                foreach (string playerId in LocallyMutedPlayers)
                {
                    if (!string.IsNullOrWhiteSpace(playerId))
                    {
                        sanitizedMutes.Add(playerId.Trim());
                    }
                }

                LocallyMutedPlayers = sanitizedMutes;
            }
        }

        public void SaveToPlayerPrefs()
        {
            ClampAll();

            var dto = new SerializedVoiceSettings
            {
                TransmissionMode = (int)TransmissionMode,
                PushToTalkKeyName = PushToTalkKeyName,
                ToggleMuteKeyName = ToggleMuteKeyName,
                VadSensitivity = VadSensitivity,
                VadNoiseFloor = VadNoiseFloor,
                MasterOutputVolume = MasterOutputVolume,
                InputGain = InputGain,
                SelectedInputDeviceId = SelectedInputDeviceId,
                SelectedOutputDeviceId = SelectedOutputDeviceId,
                PerPlayerVolumes = new List<PlayerVolumeEntry>(PerPlayerVolumes.Count),
                LocallyMutedPlayers = new List<string>(LocallyMutedPlayers.Count)
            };

            foreach (KeyValuePair<string, int> entry in PerPlayerVolumes)
            {
                dto.PerPlayerVolumes.Add(new PlayerVolumeEntry
                {
                    PlayerId = entry.Key,
                    Volume = entry.Value
                });
            }

            foreach (string playerId in LocallyMutedPlayers)
            {
                dto.LocallyMutedPlayers.Add(playerId);
            }

            string json = JsonUtility.ToJson(dto);
            PlayerPrefs.SetString(PlayerPrefsKey, json);
            PlayerPrefs.Save();
        }

        public static VoiceSettingsModel LoadFromPlayerPrefs()
        {
            var model = new VoiceSettingsModel();

            if (!PlayerPrefs.HasKey(PlayerPrefsKey))
            {
                model.ClampAll();
                return model;
            }

            string json = PlayerPrefs.GetString(PlayerPrefsKey, string.Empty);
            if (string.IsNullOrWhiteSpace(json))
            {
                model.ClampAll();
                return model;
            }

            try
            {
                SerializedVoiceSettings dto = JsonUtility.FromJson<SerializedVoiceSettings>(json);
                if (dto == null)
                {
                    model.ClampAll();
                    return model;
                }

                model.TransmissionMode = Enum.IsDefined(typeof(VoiceTransmissionMode), dto.TransmissionMode)
                    ? (VoiceTransmissionMode)dto.TransmissionMode
                    : VoiceTransmissionMode.PushToTalk;
                model.PushToTalkKeyName = dto.PushToTalkKeyName;
                model.ToggleMuteKeyName = dto.ToggleMuteKeyName;
                model.VadSensitivity = dto.VadSensitivity;
                model.VadNoiseFloor = dto.VadNoiseFloor;
                model.MasterOutputVolume = dto.MasterOutputVolume;
                model.InputGain = dto.InputGain;
                model.SelectedInputDeviceId = dto.SelectedInputDeviceId;
                model.SelectedOutputDeviceId = dto.SelectedOutputDeviceId;

                model.PerPlayerVolumes = new Dictionary<string, int>();
                if (dto.PerPlayerVolumes != null)
                {
                    for (int i = 0; i < dto.PerPlayerVolumes.Count; i++)
                    {
                        PlayerVolumeEntry entry = dto.PerPlayerVolumes[i];
                        if (!string.IsNullOrWhiteSpace(entry.PlayerId))
                        {
                            model.PerPlayerVolumes[entry.PlayerId.Trim()] = Mathf.Clamp(entry.Volume, 0, 100);
                        }
                    }
                }

                model.LocallyMutedPlayers = new HashSet<string>();
                if (dto.LocallyMutedPlayers != null)
                {
                    for (int i = 0; i < dto.LocallyMutedPlayers.Count; i++)
                    {
                        string playerId = dto.LocallyMutedPlayers[i];
                        if (!string.IsNullOrWhiteSpace(playerId))
                        {
                            model.LocallyMutedPlayers.Add(playerId.Trim());
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[VoiceSettingsModel] Failed to deserialize saved voice settings; falling back to defaults. {ex.Message}");
                model = new VoiceSettingsModel();
            }

            model.ClampAll();
            return model;
        }

        public static int PercentToVivoxVolume(int percent0To100)
        {
            int clampedPercent = Mathf.Clamp(percent0To100, 0, 100);
            float mappedDb = Mathf.Lerp(VivoxMinDb, VivoxMaxDb, clampedPercent / 100f);
            return Mathf.Clamp(Mathf.RoundToInt(mappedDb), VivoxMinDb, VivoxMaxDb);
        }
    }
}
