#nullable enable

using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using UnityEngine;

namespace MaSoi3D.Networking
{
    [Serializable]
    public sealed class LanRoomBroadcastInfo
    {
        public string RoomCode { get; set; } = string.Empty;
        public string HostName { get; set; } = string.Empty;
        public string HostAddress { get; set; } = string.Empty;
        public ushort GamePort { get; set; }
        public int CurrentPlayers { get; set; }
        public int MaxPlayers { get; set; }
        public DateTime LastSeenUtc { get; set; }

        public bool HasSameMetadata(LanRoomBroadcastInfo? other)
        {
            if (other == null)
            {
                return false;
            }

            return string.Equals(RoomCode, other.RoomCode, StringComparison.Ordinal)
                   && string.Equals(HostName, other.HostName, StringComparison.Ordinal)
                   && string.Equals(HostAddress, other.HostAddress, StringComparison.Ordinal)
                   && GamePort == other.GamePort
                   && CurrentPlayers == other.CurrentPlayers
                   && MaxPlayers == other.MaxPlayers;
        }
    }

    public class LanDiscoveryService : MonoBehaviour
    {
        public const int DiscoveryPort = 47777;
        public const string BeaconPrefix = "MS3D_LAN";

        private const float BroadcastIntervalSeconds = 1.2f;
        private const double RoomExpirationSeconds = 5.0;
        private const char BeaconDelimiter = '|';

        public event Action<IReadOnlyList<LanRoomBroadcastInfo>>? OnRoomsUpdated;

        public IReadOnlyList<LanRoomBroadcastInfo> DiscoveredRooms => _rooms.Values.ToList();
        public bool IsBroadcasting { get; private set; }
        public bool IsListening { get; private set; }

        private readonly Dictionary<string, LanRoomBroadcastInfo> _rooms = new Dictionary<string, LanRoomBroadcastInfo>(StringComparer.Ordinal);
        private readonly ConcurrentQueue<LanRoomBroadcastInfo> _incomingQueue = new ConcurrentQueue<LanRoomBroadcastInfo>();
        private readonly List<string> _expiredKeys = new List<string>();

        private readonly object _broadcastLock = new object();
        private readonly object _listenLock = new object();

        private UdpClient? _broadcastClient;
        private CancellationTokenSource? _broadcastCts;
        private Task? _broadcastTask;

        private UdpClient? _listenClient;
        private CancellationTokenSource? _listenCts;
        private Task? _listenTask;

        public void StartBroadcasting(
            string roomCode,
            string hostName,
            ushort gamePort,
            Func<int> getPlayerCount,
            int maxPlayers = 20)
        {
            StopBroadcasting();

            string safeRoomCode = SanitizeField(roomCode);
            string safeHostName = SanitizeField(hostName);
            Func<int> safePlayerCountProvider = getPlayerCount ?? (() => 0);
            int safeMaxPlayers = Math.Max(1, maxPlayers);

            UdpClient? client = null;
            CancellationTokenSource? cts = null;

            try
            {
                client = new UdpClient();
                client.EnableBroadcast = true;
                cts = new CancellationTokenSource();

                lock (_broadcastLock)
                {
                    _broadcastClient = client;
                    _broadcastCts = cts;
                    IsBroadcasting = true;
                }

                IPEndPoint targetEndPoint = new IPEndPoint(IPAddress.Broadcast, DiscoveryPort);
                _broadcastTask = BroadcastLoopAsync(
                    client,
                    targetEndPoint,
                    safeRoomCode,
                    safeHostName,
                    gamePort,
                    safePlayerCountProvider,
                    safeMaxPlayers,
                    cts.Token);
            }
            catch (Exception ex)
            {
                Debug.LogError($"[LanDiscoveryService] Failed to start LAN broadcasting: {ex.Message}");
                SafeDisposeUdpClient(client);
                SafeCancelAndDisposeCts(cts);

                lock (_broadcastLock)
                {
                    _broadcastClient = null;
                    _broadcastCts = null;
                    _broadcastTask = null;
                    IsBroadcasting = false;
                }
            }
        }

        public void StopBroadcasting()
        {
            UdpClient? client;
            CancellationTokenSource? cts;

            lock (_broadcastLock)
            {
                client = _broadcastClient;
                cts = _broadcastCts;
                _broadcastClient = null;
                _broadcastCts = null;
                _broadcastTask = null;
                IsBroadcasting = false;
            }

            SafeCancelCts(cts);
            SafeDisposeUdpClient(client);
            SafeDisposeCts(cts);
        }

        public void StartListening()
        {
            StopListening();
            DrainIncomingQueue();

            UdpClient? client = null;
            CancellationTokenSource? cts = null;

            try
            {
                client = new UdpClient();
                client.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);

                try
                {
                    client.ExclusiveAddressUse = false;
                }
                catch (SocketException)
                {
                    // Not supported on all platforms.
                }
                catch (PlatformNotSupportedException)
                {
                    // Not supported on all platforms.
                }

                client.EnableBroadcast = true;
                client.Client.Bind(new IPEndPoint(IPAddress.Any, DiscoveryPort));

                cts = new CancellationTokenSource();
                CancellationToken token = cts.Token;

                lock (_listenLock)
                {
                    _listenClient = client;
                    _listenCts = cts;
                    IsListening = true;
                }

                UdpClient boundClient = client;
                _listenTask = Task.Run(() => ListenLoopAsync(boundClient, token), token);
            }
            catch (Exception ex)
            {
                Debug.LogError($"[LanDiscoveryService] Failed to start LAN listener on port {DiscoveryPort}: {ex.Message}");
                SafeDisposeUdpClient(client);
                SafeCancelAndDisposeCts(cts);

                lock (_listenLock)
                {
                    _listenClient = null;
                    _listenCts = null;
                    _listenTask = null;
                    IsListening = false;
                }
            }
        }

        public void StopListening()
        {
            UdpClient? client;
            CancellationTokenSource? cts;

            lock (_listenLock)
            {
                client = _listenClient;
                cts = _listenCts;
                _listenClient = null;
                _listenCts = null;
                _listenTask = null;
                IsListening = false;
            }

            SafeCancelCts(cts);
            SafeDisposeUdpClient(client);
            SafeDisposeCts(cts);
            DrainIncomingQueue();
        }

        private void Update()
        {
            bool changed = false;

            while (_incomingQueue.TryDequeue(out LanRoomBroadcastInfo? incoming))
            {
                if (incoming == null)
                {
                    continue;
                }

                string key = BuildRoomKey(incoming.HostAddress, incoming.GamePort);
                if (_rooms.TryGetValue(key, out LanRoomBroadcastInfo? existing))
                {
                    if (!existing.HasSameMetadata(incoming))
                    {
                        _rooms[key] = incoming;
                        changed = true;
                    }
                    else
                    {
                        existing.LastSeenUtc = incoming.LastSeenUtc;
                    }
                }
                else
                {
                    _rooms[key] = incoming;
                    changed = true;
                }
            }

            if (_rooms.Count > 0)
            {
                DateTime nowUtc = DateTime.UtcNow;
                _expiredKeys.Clear();

                foreach (KeyValuePair<string, LanRoomBroadcastInfo> kvp in _rooms)
                {
                    if ((nowUtc - kvp.Value.LastSeenUtc).TotalSeconds > RoomExpirationSeconds)
                    {
                        _expiredKeys.Add(kvp.Key);
                    }
                }

                if (_expiredKeys.Count > 0)
                {
                    for (int i = 0; i < _expiredKeys.Count; i++)
                    {
                        _rooms.Remove(_expiredKeys[i]);
                    }

                    _expiredKeys.Clear();
                    changed = true;
                }
            }

            if (changed)
            {
                OnRoomsUpdated?.Invoke(_rooms.Values.ToList());
            }
        }

        private void OnApplicationQuit()
        {
            StopBroadcasting();
            StopListening();
        }

        private void OnDestroy()
        {
            StopBroadcasting();
            StopListening();
            _rooms.Clear();
            _expiredKeys.Clear();
            OnRoomsUpdated = null;
        }

        private async Task BroadcastLoopAsync(
            UdpClient client,
            IPEndPoint targetEndPoint,
            string roomCode,
            string hostName,
            ushort gamePort,
            Func<int> getPlayerCount,
            int maxPlayers,
            CancellationToken ct)
        {
            try
            {
                while (!ct.IsCancellationRequested)
                {
                    int currentPlayers = 0;
                    try
                    {
                        currentPlayers = Math.Max(0, getPlayerCount());
                    }
                    catch (Exception ex)
                    {
                        Debug.LogWarning($"[LanDiscoveryService] Player count callback failed: {ex.Message}");
                    }

                    string payload = $"{BeaconPrefix}{BeaconDelimiter}{roomCode}{BeaconDelimiter}{hostName}{BeaconDelimiter}{gamePort}{BeaconDelimiter}{currentPlayers}{BeaconDelimiter}{maxPlayers}";
                    byte[] datagram = Encoding.UTF8.GetBytes(payload);

                    try
                    {
                        await client.SendAsync(datagram, datagram.Length, targetEndPoint);
                    }
                    catch (ObjectDisposedException)
                    {
                        break;
                    }
                    catch (SocketException ex)
                    {
                        if (ct.IsCancellationRequested)
                        {
                            break;
                        }

                        Debug.LogWarning($"[LanDiscoveryService] Broadcast send failed: {ex.Message}");
                    }

                    if (ct.IsCancellationRequested)
                    {
                        break;
                    }

                    await Task.Delay(TimeSpan.FromSeconds(BroadcastIntervalSeconds), ct);
                }
            }
            catch (OperationCanceledException)
            {
                // Expected when broadcasting stops.
            }
            catch (ObjectDisposedException)
            {
                // Expected when socket or cancellation source is disposed.
            }
            catch (Exception ex)
            {
                if (!ct.IsCancellationRequested)
                {
                    Debug.LogWarning($"[LanDiscoveryService] Broadcast loop ended unexpectedly: {ex.Message}");
                }
            }
        }

        private async Task ListenLoopAsync(UdpClient client, CancellationToken ct)
        {
            try
            {
                while (!ct.IsCancellationRequested)
                {
                    UdpReceiveResult result;
                    try
                    {
                        result = await client.ReceiveAsync().ConfigureAwait(false);
                    }
                    catch (ObjectDisposedException)
                    {
                        break;
                    }
                    catch (SocketException ex)
                    {
                        if (ct.IsCancellationRequested
                            || ex.SocketErrorCode == SocketError.OperationAborted
                            || ex.SocketErrorCode == SocketError.Interrupted)
                        {
                            break;
                        }

                        if (ex.SocketErrorCode == SocketError.ConnectionReset)
                        {
                            continue;
                        }

                        Debug.LogWarning($"[LanDiscoveryService] Listener socket error ({ex.SocketErrorCode}): {ex.Message}");
                        continue;
                    }

                    if (ct.IsCancellationRequested)
                    {
                        break;
                    }

                    if (TryParseBeacon(result.Buffer, result.RemoteEndPoint, out LanRoomBroadcastInfo? info) && info != null)
                    {
                        _incomingQueue.Enqueue(info);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                // Expected when listening stops.
            }
            catch (ObjectDisposedException)
            {
                // Expected when socket is disposed during shutdown.
            }
            catch (Exception ex)
            {
                if (!ct.IsCancellationRequested)
                {
                    Debug.LogWarning($"[LanDiscoveryService] Listen loop ended unexpectedly: {ex.Message}");
                }
            }
        }

        private static bool TryParseBeacon(byte[] buffer, IPEndPoint remoteEndPoint, out LanRoomBroadcastInfo? info)
        {
            info = null;

            if (buffer == null || buffer.Length == 0 || remoteEndPoint == null)
            {
                return false;
            }

            string message;
            try
            {
                message = Encoding.UTF8.GetString(buffer);
            }
            catch (Exception)
            {
                return false;
            }

            string[] parts = message.Split(BeaconDelimiter);
            if (parts.Length != 6)
            {
                return false;
            }

            if (!string.Equals(parts[0], BeaconPrefix, StringComparison.Ordinal))
            {
                return false;
            }

            string roomCode = parts[1].Trim();
            if (string.IsNullOrEmpty(roomCode))
            {
                return false;
            }

            string hostName = parts[2].Trim();

            if (!ushort.TryParse(
                    parts[3],
                    System.Globalization.NumberStyles.Integer,
                    System.Globalization.CultureInfo.InvariantCulture,
                    out ushort gamePort) || gamePort == 0)
            {
                return false;
            }

            if (!int.TryParse(
                    parts[4],
                    System.Globalization.NumberStyles.Integer,
                    System.Globalization.CultureInfo.InvariantCulture,
                    out int currentPlayers) || currentPlayers < 0)
            {
                return false;
            }

            if (!int.TryParse(
                    parts[5],
                    System.Globalization.NumberStyles.Integer,
                    System.Globalization.CultureInfo.InvariantCulture,
                    out int maxPlayers) || maxPlayers <= 0)
            {
                return false;
            }

            info = new LanRoomBroadcastInfo
            {
                RoomCode = roomCode,
                HostName = hostName,
                HostAddress = remoteEndPoint.Address.ToString(),
                GamePort = gamePort,
                CurrentPlayers = currentPlayers,
                MaxPlayers = maxPlayers,
                LastSeenUtc = DateTime.UtcNow
            };

            return true;
        }

        private static string BuildRoomKey(string hostAddress, ushort gamePort)
        {
            return $"{hostAddress}:{gamePort}";
        }

        private static string SanitizeField(string? value)
        {
            if (string.IsNullOrEmpty(value))
            {
                return string.Empty;
            }

            return value
                .Replace(BeaconDelimiter, ' ')
                .Replace('\r', ' ')
                .Replace('\n', ' ')
                .Trim();
        }

        private void DrainIncomingQueue()
        {
            while (_incomingQueue.TryDequeue(out _))
            {
            }
        }

        private static void SafeCancelCts(CancellationTokenSource? cts)
        {
            if (cts == null)
            {
                return;
            }

            try
            {
                if (!cts.IsCancellationRequested)
                {
                    cts.Cancel();
                }
            }
            catch (ObjectDisposedException)
            {
            }
        }

        private static void SafeDisposeCts(CancellationTokenSource? cts)
        {
            if (cts == null)
            {
                return;
            }

            try
            {
                cts.Dispose();
            }
            catch (ObjectDisposedException)
            {
            }
        }

        private static void SafeCancelAndDisposeCts(CancellationTokenSource? cts)
        {
            SafeCancelCts(cts);
            SafeDisposeCts(cts);
        }

        private static void SafeDisposeUdpClient(UdpClient? client)
        {
            if (client == null)
            {
                return;
            }

            try
            {
                client.Close();
            }
            catch (ObjectDisposedException)
            {
            }
            catch (SocketException)
            {
            }

            try
            {
                client.Dispose();
            }
            catch (ObjectDisposedException)
            {
            }
        }
    }
}
