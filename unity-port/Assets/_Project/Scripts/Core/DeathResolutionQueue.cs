#nullable enable

using System;
using System.Collections.Generic;

namespace MaSoi3D.Core
{
    public enum DeathDrainStatus
    {
        Completed,
        PausedForHunter
    }

    public class DeathDrainResult
    {
        public DeathDrainStatus Status { get; set; }
        public string? HunterId { get; set; }
        public List<DeathEvent> ProcessedDeaths { get; set; } = new List<DeathEvent>();
    }

    public class DeathResolutionQueue
    {
        private readonly Queue<DeathEvent> _queue = new Queue<DeathEvent>();
        private string? _pausedHunterId;

        public void Enqueue(DeathEvent deathEvent)
        {
            if (deathEvent == null)
            {
                return;
            }

            _queue.Enqueue(deathEvent);
        }

        public void EnqueueMany(IEnumerable<DeathEvent> events)
        {
            if (events == null)
            {
                return;
            }

            foreach (DeathEvent deathEvent in events)
            {
                Enqueue(deathEvent);
            }
        }

        public void PauseForHunter(string hunterId)
        {
            _pausedHunterId = hunterId;
        }

        public bool HasPending()
        {
            return _queue.Count > 0;
        }

        public void Clear()
        {
            _queue.Clear();
            _pausedHunterId = null;
        }

        public DeathDrainResult Drain(RoomState room)
        {
            if (room == null)
            {
                throw new ArgumentNullException(nameof(room));
            }

            _pausedHunterId = null;
            var processedDeaths = new List<DeathEvent>();

            while (_queue.Count > 0)
            {
                DeathEvent deathEvent = _queue.Dequeue();
                PlayerState? player = FindPlayer(room, deathEvent.PlayerId);
                if (player == null || !player.IsAlive)
                {
                    continue;
                }

                player.IsAlive = false;
                processedDeaths.Add(deathEvent);

                if (player.Role.HasValue)
                {
                    RoleRegistry.GetDefinition(player.Role.Value)
                        .OnDeath(new DeathHookContext(room, room.Settings.Rules, this), player, deathEvent);
                }

                if (room.Lovers != null
                    && room.Lovers.Length == 2
                    && (room.Lovers[0] == player.Id || room.Lovers[1] == player.Id))
                {
                    string partnerId = room.Lovers[0] == player.Id ? room.Lovers[1] : room.Lovers[0];
                    PlayerState? partner = FindPlayer(room, partnerId);
                    if (partner != null && partner.IsAlive)
                    {
                        Enqueue(new DeathEvent(partnerId, DeathCause.Heartbreak, player.Id));
                    }
                }

                if (!string.IsNullOrEmpty(_pausedHunterId))
                {
                    return new DeathDrainResult
                    {
                        Status = DeathDrainStatus.PausedForHunter,
                        HunterId = _pausedHunterId,
                        ProcessedDeaths = processedDeaths
                    };
                }
            }

            return new DeathDrainResult
            {
                Status = DeathDrainStatus.Completed,
                ProcessedDeaths = processedDeaths
            };
        }

        private static PlayerState? FindPlayer(RoomState room, string playerId)
        {
            if (room.Players == null || string.IsNullOrEmpty(playerId))
            {
                return null;
            }

            foreach (PlayerState player in room.Players)
            {
                if (player != null && player.Id == playerId)
                {
                    return player;
                }
            }

            return null;
        }
    }
}
