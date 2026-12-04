#nullable enable

using System;
using System.Threading.Tasks;
using UnityEngine;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using Unity.Services.Core;
using Unity.Services.Authentication;
using Unity.Services.Relay;
using Unity.Services.Relay.Models;
using MaSoi3D.Core;

namespace MaSoi3D.Networking
{
    public class NetworkManagerController : MonoBehaviour
    {
        private const string RelayConnectionType = "dtls";
        private const string RoomCodeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        private const int RoomCodeLength = 6;

        public static NetworkManagerController? Instance { get; private set; }

        [Header("Networking Components")]
        [SerializeField] private NetworkManager? networkManager;
        [SerializeField] private UnityTransport? unityTransport;
        [SerializeField] private LanDiscoveryService? lanDiscovery;
        [SerializeField] private ushort defaultLanPort = 7777;

        private Task<bool>? _initializationTask;
        private bool _isDisconnecting;
        private bool _callbacksRegistered;

        public NetworkTransportMode CurrentMode { get; private set; }
        public string CurrentRoomCode { get; private set; } = string.Empty;
        public bool IsOnlineServicesReady { get; private set; }
        public string LocalPlayerName { get; private set; } = "Người chơi";
        public PlayerAppearance LocalAppearance { get; private set; } = new PlayerAppearance();

        public event Action<string>? OnStatusMessage;
        public event Action<string>? OnErrorMessage;
        public event Action<string, NetworkTransportMode>? OnRoomCodeReady;
        public event Action? OnConnectedAsHost;
        public event Action? OnConnectedAsClient;
        public event Action? OnDisconnected;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            DontDestroyOnLoad(gameObject);

            ResolveComponents();
            RegisterNetworkCallbacks();
        }

        private void OnDestroy()
        {
            UnregisterNetworkCallbacks();

            if (Instance == this)
            {
                Instance = null;
            }
        }

        private void OnApplicationQuit()
        {
            lanDiscovery?.StopBroadcasting();
            lanDiscovery?.StopListening();
        }

        public async Task<bool> InitializeUnityServicesAsync()
        {
            if (IsOnlineServicesReady &&
                UnityServices.State == ServicesInitializationState.Initialized &&
                AuthenticationService.Instance.IsSignedIn)
            {
                return true;
            }

            if (_initializationTask != null)
            {
                return await _initializationTask;
            }

            _initializationTask = InitializeUnityServicesInternalAsync();

            try
            {
                return await _initializationTask;
            }
            finally
            {
                _initializationTask = null;
            }
        }

        public async Task<string?> HostWithRelayAsync(string playerName, PlayerAppearance appearance)
        {
            SetLocalProfile(playerName, appearance);

            if (!EnsureTransportReferences())
            {
                return null;
            }

            ShutdownExistingSessionSilently();

            OnStatusMessage?.Invoke("Đang khởi tạo dịch vụ trực tuyến...");
            bool servicesReady = await InitializeUnityServicesAsync();
            if (!servicesReady)
            {
                OnErrorMessage?.Invoke("Không thể kết nối Unity Relay. Vui lòng kiểm tra Internet hoặc chuyển sang chơi LAN.");
                return null;
            }

            try
            {
                OnStatusMessage?.Invoke("Đang tạo phòng trên Relay...");
                int maxConnections = Math.Max(1, GameConstants.MaxPlayers - 1);
                Allocation allocation = await RelayService.Instance.CreateAllocationAsync(maxConnections);
                string joinCode = await RelayService.Instance.GetJoinCodeAsync(allocation.AllocationId);

                unityTransport!.SetRelayServerData(AllocationUtils.ToRelayServerData(allocation, RelayConnectionType));

                if (!networkManager!.StartHost())
                {
                    OnErrorMessage?.Invoke("Không thể khởi động máy chủ Host.");
                    return null;
                }

                CurrentMode = NetworkTransportMode.Relay;
                CurrentRoomCode = joinCode;

                OnStatusMessage?.Invoke($"Đã tạo phòng Relay thành công. Mã phòng: {joinCode}");
                OnRoomCodeReady?.Invoke(joinCode, NetworkTransportMode.Relay);
                OnConnectedAsHost?.Invoke();

                return joinCode;
            }
            catch (RelayServiceException ex)
            {
                Debug.LogError($"[NetworkManagerController] Relay host error: {ex.Message}");
                OnErrorMessage?.Invoke($"Lỗi tạo phòng Relay: {ex.Message}");
                return null;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[NetworkManagerController] Unexpected error hosting Relay: {ex.Message}");
                OnErrorMessage?.Invoke("Đã xảy ra lỗi khi tạo phòng trực tuyến.");
                return null;
            }
        }

        public async Task<bool> JoinWithRelayAsync(string joinCode, string playerName, PlayerAppearance appearance)
        {
            SetLocalProfile(playerName, appearance);

            string normalizedCode = string.IsNullOrWhiteSpace(joinCode)
                ? string.Empty
                : joinCode.Trim().ToUpperInvariant();

            if (string.IsNullOrEmpty(normalizedCode))
            {
                OnErrorMessage?.Invoke("Vui lòng nhập mã phòng hợp lệ.");
                return false;
            }

            if (!EnsureTransportReferences())
            {
                return false;
            }

            ShutdownExistingSessionSilently();

            OnStatusMessage?.Invoke("Đang khởi tạo dịch vụ trực tuyến...");
            bool servicesReady = await InitializeUnityServicesAsync();
            if (!servicesReady)
            {
                OnErrorMessage?.Invoke("Không thể kết nối Unity Relay. Vui lòng kiểm tra Internet hoặc chuyển sang chơi LAN.");
                return false;
            }

            try
            {
                OnStatusMessage?.Invoke($"Đang tham gia phòng {normalizedCode}...");
                JoinAllocation joinAlloc = await RelayService.Instance.JoinAllocationAsync(normalizedCode);

                unityTransport!.SetRelayServerData(AllocationUtils.ToRelayServerData(joinAlloc, RelayConnectionType));

                if (!networkManager!.StartClient())
                {
                    OnErrorMessage?.Invoke("Không thể kết nối tới phòng Relay.");
                    return false;
                }

                CurrentMode = NetworkTransportMode.Relay;
                CurrentRoomCode = normalizedCode;
                return true;
            }
            catch (RelayServiceException ex)
            {
                Debug.LogError($"[NetworkManagerController] Relay join error: {ex.Message}");
                OnErrorMessage?.Invoke($"Không tìm thấy hoặc không thể vào phòng ({ex.Message}).");
                return false;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[NetworkManagerController] Unexpected error joining Relay: {ex.Message}");
                OnErrorMessage?.Invoke("Đã xảy ra lỗi khi tham gia phòng trực tuyến.");
                return false;
            }
        }

        public string HostOnLan(string playerName, PlayerAppearance appearance, ushort port = 7777)
        {
            SetLocalProfile(playerName, appearance);

            if (!EnsureTransportReferences())
            {
                return string.Empty;
            }

            ShutdownExistingSessionSilently();

            ushort effectivePort = port == 0 ? defaultLanPort : port;
            string roomCode = GenerateRoomCode();

            unityTransport!.SetConnectionData("0.0.0.0", effectivePort);

            if (!networkManager!.StartHost())
            {
                OnErrorMessage?.Invoke("Không thể khởi động phòng LAN.");
                return string.Empty;
            }

            lanDiscovery?.StartBroadcasting(roomCode, LocalPlayerName, effectivePort);

            CurrentMode = NetworkTransportMode.Lan;
            CurrentRoomCode = roomCode;

            OnStatusMessage?.Invoke($"Đã tạo phòng LAN trên cổng {effectivePort}. Mã phòng: {roomCode}");
            OnRoomCodeReady?.Invoke(roomCode, NetworkTransportMode.Lan);
            OnConnectedAsHost?.Invoke();

            return roomCode;
        }

        public bool JoinOnLan(string ipAddress, ushort port, string playerName, PlayerAppearance appearance)
        {
            SetLocalProfile(playerName, appearance);

            if (string.IsNullOrWhiteSpace(ipAddress))
            {
                OnErrorMessage?.Invoke("Vui lòng nhập địa chỉ IP hợp lệ.");
                return false;
            }

            if (!EnsureTransportReferences())
            {
                return false;
            }

            ShutdownExistingSessionSilently();

            string trimmedIp = ipAddress.Trim();
            ushort effectivePort = port == 0 ? defaultLanPort : port;

            unityTransport!.SetConnectionData(trimmedIp, effectivePort);

            if (!networkManager!.StartClient())
            {
                OnErrorMessage?.Invoke($"Không thể kết nối tới {trimmedIp}:{effectivePort}.");
                return false;
            }

            CurrentMode = NetworkTransportMode.Lan;
            CurrentRoomCode = string.Empty;

            OnStatusMessage?.Invoke($"Đang kết nối LAN tới {trimmedIp}:{effectivePort}...");
            return true;
        }

        public void Disconnect()
        {
            if (_isDisconnecting)
            {
                return;
            }

            _isDisconnecting = true;

            try
            {
                lanDiscovery?.StopBroadcasting();
                lanDiscovery?.StopListening();

                if (networkManager != null && (networkManager.IsListening || networkManager.IsClient || networkManager.IsServer))
                {
                    networkManager.Shutdown();
                }

                CurrentRoomCode = string.Empty;
                OnDisconnected?.Invoke();
            }
            finally
            {
                _isDisconnecting = false;
            }
        }

        private async Task<bool> InitializeUnityServicesInternalAsync()
        {
            try
            {
                if (UnityServices.State != ServicesInitializationState.Initialized)
                {
                    await UnityServices.InitializeAsync();
                }

                if (!AuthenticationService.Instance.IsSignedIn)
                {
                    await AuthenticationService.Instance.SignInAnonymouslyAsync();
                }

                IsOnlineServicesReady = true;
                OnStatusMessage?.Invoke("Dịch vụ trực tuyến đã sẵn sàng.");
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[NetworkManagerController] Offline fallback triggered: {ex.Message}");
                IsOnlineServicesReady = false;
                OnStatusMessage?.Invoke("Chế độ Offline — sẵn sàng chơi qua mạng LAN.");
                return false;
            }
        }

        private void ResolveComponents()
        {
            if (networkManager == null)
            {
                networkManager = GetComponent<NetworkManager>();
                if (networkManager == null)
                {
                    networkManager = NetworkManager.Singleton;
                }
            }

            if (unityTransport == null && networkManager != null)
            {
                unityTransport = networkManager.GetComponent<UnityTransport>();
            }

            if (unityTransport == null)
            {
                unityTransport = GetComponent<UnityTransport>();
            }

            if (lanDiscovery == null)
            {
                lanDiscovery = GetComponent<LanDiscoveryService>();
            }
        }

        private bool EnsureTransportReferences()
        {
            ResolveComponents();
            RegisterNetworkCallbacks();

            if (networkManager == null || unityTransport == null)
            {
                OnErrorMessage?.Invoke("Thiếu thành phần NetworkManager hoặc UnityTransport.");
                return false;
            }

            return true;
        }

        private void RegisterNetworkCallbacks()
        {
            if (_callbacksRegistered || networkManager == null)
            {
                return;
            }

            networkManager.OnClientConnectedCallback += HandleClientConnected;
            networkManager.OnClientDisconnectCallback += HandleClientDisconnected;
            networkManager.OnTransportFailure += HandleTransportFailure;
            _callbacksRegistered = true;
        }

        private void UnregisterNetworkCallbacks()
        {
            if (!_callbacksRegistered || networkManager == null)
            {
                return;
            }

            networkManager.OnClientConnectedCallback -= HandleClientConnected;
            networkManager.OnClientDisconnectCallback -= HandleClientDisconnected;
            networkManager.OnTransportFailure -= HandleTransportFailure;
            _callbacksRegistered = false;
        }

        private void HandleClientConnected(ulong clientId)
        {
            if (networkManager == null)
            {
                return;
            }

            if (!networkManager.IsHost && clientId == networkManager.LocalClientId)
            {
                OnStatusMessage?.Invoke("Đã kết nối tới phòng chơi.");
                OnConnectedAsClient?.Invoke();
            }
        }

        private void HandleClientDisconnected(ulong clientId)
        {
            if (networkManager == null || _isDisconnecting)
            {
                return;
            }

            if (!networkManager.IsServer && clientId == networkManager.LocalClientId)
            {
                if (!string.IsNullOrEmpty(networkManager.DisconnectReason))
                {
                    OnErrorMessage?.Invoke(networkManager.DisconnectReason);
                }

                CurrentRoomCode = string.Empty;
                OnDisconnected?.Invoke();
            }
        }

        private void HandleTransportFailure()
        {
            OnErrorMessage?.Invoke("Kết nối mạng gặp sự cố.");
            Disconnect();
        }

        private void ShutdownExistingSessionSilently()
        {
            _isDisconnecting = true;

            try
            {
                lanDiscovery?.StopBroadcasting();
                lanDiscovery?.StopListening();

                if (networkManager != null && (networkManager.IsListening || networkManager.IsClient || networkManager.IsServer))
                {
                    networkManager.Shutdown();
                }

                CurrentRoomCode = string.Empty;
            }
            finally
            {
                _isDisconnecting = false;
            }
        }

        private void SetLocalProfile(string playerName, PlayerAppearance appearance)
        {
            LocalPlayerName = string.IsNullOrWhiteSpace(playerName) ? "Người chơi" : playerName.Trim();
            LocalAppearance = appearance;
        }

        private static string GenerateRoomCode()
        {
            char[] buffer = new char[RoomCodeLength];
            for (int i = 0; i < RoomCodeLength; i++)
            {
                buffer[i] = RoomCodeAlphabet[UnityEngine.Random.Range(0, RoomCodeAlphabet.Length)];
            }

            return new string(buffer);
        }
    }
}
