using System;
using System.Collections.Generic;
using System.Linq;
using Unity.Services.Vivox;

namespace MaSoi3D.Voice
{
    [Serializable]
    public class VoiceParticipantView
    {
        public string PlayerId = string.Empty;
        public string DisplayName = string.Empty;
        public string ChannelName = string.Empty;
        public bool IsSpeaking;
        public bool IsLocallyMuted;
        public int LocalVolumePercent = 100;
    }

    /// <summary>
    /// Tracks active Vivox participants mapped to PlayerId, caches SpeechDetected state
    /// for 3D head billboards, and applies per-player local volume & mute overrides.
    /// </summary>
    public class VoiceParticipantRegistry
    {
        private readonly Dictionary<string, VivoxParticipant> _participants = new Dictionary<string, VivoxParticipant>();
        private readonly Dictionary<string, Action> _speechHandlers = new Dictionary<string, Action>();
        private readonly Dictionary<string, VoiceParticipantView> _views = new Dictionary<string, VoiceParticipantView>();

        public event Action<string, bool>? OnPlayerSpeechChanged;
        public event Action<IReadOnlyList<VoiceParticipantView>>? OnParticipantsChanged;

        public void RegisterParticipant(VivoxParticipant participant, VoiceSettingsModel settings)
        {
            if (participant == null || string.IsNullOrEmpty(participant.PlayerId)) return;

            string playerId = participant.PlayerId;
            UnregisterById(playerId);

            _participants[playerId] = participant;

            int savedVol = settings.PerPlayerVolumes.TryGetValue(playerId, out int v) ? Math.Clamp(v, 0, 100) : 100;
            bool savedMute = settings.LocallyMutedPlayers.Contains(playerId);

            var view = new VoiceParticipantView
            {
                PlayerId = playerId,
                DisplayName = string.IsNullOrEmpty(participant.DisplayName) ? playerId : participant.DisplayName,
                ChannelName = participant.ChannelName ?? string.Empty,
                IsSpeaking = participant.SpeechDetected,
                IsLocallyMuted = savedMute,
                LocalVolumePercent = savedVol
            };
            _views[playerId] = view;

            try
            {
                participant.SetLocalVolume(VoiceSettingsModel.PercentToVivoxVolume(savedVol));
                if (savedMute) participant.MutePlayerLocally();
                else participant.UnmutePlayerLocally();
            }
            catch
            {
                // Ignore transient Vivox participant state errors
            }

            Action handler = () =>
            {
                if (_views.TryGetValue(playerId, out var current))
                {
                    bool speaking = participant.SpeechDetected;
                    if (current.IsSpeaking != speaking)
                    {
                        current.IsSpeaking = speaking;
                        OnPlayerSpeechChanged?.Invoke(playerId, speaking);
                        NotifySnapshot();
                    }
                }
            };

            _speechHandlers[playerId] = handler;
            participant.ParticipantSpeechDetected += handler;

            OnPlayerSpeechChanged?.Invoke(playerId, view.IsSpeaking);
            NotifySnapshot();
        }

        public void UnregisterParticipant(VivoxParticipant participant)
        {
            if (participant == null || string.IsNullOrEmpty(participant.PlayerId)) return;
            UnregisterById(participant.PlayerId);
            NotifySnapshot();
        }

        public bool IsPlayerSpeaking(string playerId)
        {
            return _views.TryGetValue(playerId, out var view) && view.IsSpeaking;
        }

        public void SetPlayerLocalVolume(string playerId, int percent0To100)
        {
            int clamped = Math.Clamp(percent0To100, 0, 100);
            if (_views.TryGetValue(playerId, out var view))
            {
                view.LocalVolumePercent = clamped;
            }
            if (_participants.TryGetValue(playerId, out var participant))
            {
                try { participant.SetLocalVolume(VoiceSettingsModel.PercentToVivoxVolume(clamped)); }
                catch { /* Ignore if participant disconnected */ }
            }
            NotifySnapshot();
        }

        public void SetPlayerLocalMute(string playerId, bool muted)
        {
            if (_views.TryGetValue(playerId, out var view))
            {
                view.IsLocallyMuted = muted;
            }
            if (_participants.TryGetValue(playerId, out var participant))
            {
                try
                {
                    if (muted) participant.MutePlayerLocally();
                    else participant.UnmutePlayerLocally();
                }
                catch { /* Ignore if participant disconnected */ }
            }
            NotifySnapshot();
        }

        public IReadOnlyList<VoiceParticipantView> GetSnapshot()
        {
            return _views.Values.OrderBy(v => v.DisplayName, StringComparer.OrdinalIgnoreCase).ToList();
        }

        public void Clear()
        {
            foreach (var id in _participants.Keys.ToList())
            {
                UnregisterById(id);
            }
            _participants.Clear();
            _speechHandlers.Clear();
            _views.Clear();
            NotifySnapshot();
        }

        private void UnregisterById(string playerId)
        {
            if (_participants.TryGetValue(playerId, out var p) && _speechHandlers.TryGetValue(playerId, out var h))
            {
                p.ParticipantSpeechDetected -= h;
            }
            _participants.Remove(playerId);
            _speechHandlers.Remove(playerId);
            if (_views.Remove(playerId))
            {
                OnPlayerSpeechChanged?.Invoke(playerId, false);
            }
        }

        private void NotifySnapshot() => OnParticipantsChanged?.Invoke(GetSnapshot());
    }
}
