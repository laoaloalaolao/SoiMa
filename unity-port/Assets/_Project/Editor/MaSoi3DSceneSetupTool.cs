using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using MaSoi3D.Networking;
using MaSoi3D.Scene3D;
using MaSoi3D.UI;
using MaSoi3D.Voice;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace MaSoi3D.Editor
{
    /// <summary>
    /// 1-Click Unity 6 Editor automation tool for Ma Sói 3D Online:
    /// builds MainGame.unity with all systems wired, registers Build Settings, and builds Windows x64 .exe.
    /// </summary>
    public static class MaSoi3DSceneSetupTool
    {
        private const string ScenePath = "Assets/_Project/Scenes/MainGame.unity";
        private const string BridgePrefabPath = "Assets/_Project/Prefabs/GameSessionBridge.prefab";
        private const string WindowsBuildPath = "Builds/Windows/MaSoi3D.exe";

        [MenuItem("Ma Sói 3D/1. Auto-Create MainGame Scene (1-Click)", priority = 1)]
        public static void CreateAndWireMainGameScene()
        {
            EnsureFolder("Assets/_Project/Scenes");
            EnsureFolder("Assets/_Project/Prefabs");

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // 1. Main Camera + Orbit & Raycaster
            var camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.05f, 0.07f, 0.14f);
            cam.fieldOfView = 50f;
            camGo.transform.position = new Vector3(0f, 7.2f, 13f);
            camGo.transform.LookAt(new Vector3(0f, 1f, 0f));
            camGo.AddComponent<AudioListener>();
            var camRaycaster = camGo.AddComponent<CampfireCameraAndRaycaster>();

            // 2. Network Systems (NGO + UnityTransport + LAN UDP + Relay Controller)
            var netGo = new GameObject("NetworkSystems");
            var netManager = netGo.AddComponent<NetworkManager>();
            var utp = netGo.AddComponent<UnityTransport>();
            netManager.NetworkConfig = new NetworkConfig { NetworkTransport = utp };
            var lanDiscovery = netGo.AddComponent<LanDiscoveryService>();
            var netController = netGo.AddComponent<NetworkManagerController>();

            SetPrivateField(netController, "networkManager", netManager);
            SetPrivateField(netController, "unityTransport", utp);
            SetPrivateField(netController, "lanDiscovery", lanDiscovery);

            // Create GameSessionBridge Prefab & scene instance
            var bridgeGo = new GameObject("GameSessionBridge");
            bridgeGo.AddComponent<NetworkObject>();
            bridgeGo.AddComponent<GameSessionNetworkBridge>();
            PrefabUtility.SaveAsPrefabAssetAndConnect(bridgeGo, BridgePrefabPath, InteractionMode.AutomatedAction);

            // 3. Vivox Voice System
            var voiceGo = new GameObject("VoiceSystem");
            voiceGo.AddComponent<VoiceChatManager>();

            // 4. 3D Campfire World
            var worldGo = new GameObject("CampfireWorld");
            var villageBuilder = worldGo.AddComponent<CampfireVillageBuilder>();
            var effectsCtrl = worldGo.AddComponent<SceneEffects3DController>();
            var coordinator = worldGo.AddComponent<CampfireSceneCoordinator>();
            var avatarContainer = new GameObject("AvatarContainer").transform;
            avatarContainer.SetParent(worldGo.transform, false);

            SetPrivateField(coordinator, "villageBuilder", villageBuilder);
            SetPrivateField(coordinator, "effectsController", effectsCtrl);
            SetPrivateField(coordinator, "cameraAndRaycaster", camRaycaster);
            SetPrivateField(coordinator, "avatarContainer", avatarContainer);

            // 5. UI Canvas + EventSystem + Bootstrapper
            var canvasGo = new GameObject("UICanvas", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            var canvas = canvasGo.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasGo.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920f, 1080f);

            var sleepGo = new GameObject("SleepBlurOverlay", typeof(RectTransform), typeof(Image), typeof(CanvasGroup));
            sleepGo.transform.SetParent(canvasGo.transform, false);
            var sleepImg = sleepGo.GetComponent<Image>();
            sleepImg.color = new Color(0.02f, 0.04f, 0.1f, 0.72f);
            sleepImg.raycastTarget = false;
            var sleepGroup = sleepGo.GetComponent<CanvasGroup>();
            sleepGroup.alpha = 0f;
            sleepGroup.blocksRaycasts = false;
            SetPrivateField(camRaycaster, "targetCamera", cam);
            SetPrivateField(camRaycaster, "sleepBlurOverlay", sleepGroup);

            var lobbyGo = new GameObject("LobbyScreenUI", typeof(RectTransform));
            lobbyGo.transform.SetParent(canvasGo.transform, false);
            var lobbyUi = lobbyGo.AddComponent<LobbyScreenUI>();
            var roleSetupUi = lobbyGo.AddComponent<LobbyRoleSetupUI>();
            SetPrivateField(lobbyUi, "roleSetupUI", roleSetupUi);
            SetPrivateField(lobbyUi, "lanDiscovery", lanDiscovery);

            var hudGo = new GameObject("GameHudUI", typeof(RectTransform));
            hudGo.transform.SetParent(canvasGo.transform, false);
            var hudUi = hudGo.AddComponent<GameHudUI>();
            SetPrivateField(hudUi, "sceneCoordinator", coordinator);

            var voiceUiGo = new GameObject("VoiceSettingsUI", typeof(RectTransform));
            voiceUiGo.transform.SetParent(canvasGo.transform, false);
            var voiceUi = voiceUiGo.AddComponent<VoiceSettingsUI>();

            var bootstrapGo = new GameObject("GameAppBootstrapper");
            var bootstrap = bootstrapGo.AddComponent<GameAppBootstrapper>();
            SetPrivateField(bootstrap, "lobbyUI", lobbyUi);
            SetPrivateField(bootstrap, "gameHudUI", hudUi);
            SetPrivateField(bootstrap, "voiceSettingsUI", voiceUi);
            SetPrivateField(bootstrap, "sceneCoordinator", coordinator);

            var eventSysGo = new GameObject("EventSystem", typeof(EventSystem));
#if ENABLE_INPUT_SYSTEM
            eventSysGo.AddComponent<InputSystemUIInputModule>();
#else
            eventSysGo.AddComponent<StandaloneInputModule>();
#endif

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();

            Debug.Log($"[Ma Sói 3D] Đã tạo và nối hoàn chỉnh Scene: {ScenePath}");
        }

        [MenuItem("Ma Sói 3D/2. Build Windows x64 (.exe)", priority = 2)]
        public static void BuildWindowsExecutable()
        {
            if (!File.Exists(ScenePath))
            {
                CreateAndWireMainGameScene();
            }

            PlayerSettings.companyName = "MaSoi3DStudio";
            PlayerSettings.productName = "Ma Soi 3D Online";
            PlayerSettings.runInBackground = true;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.defaultScreenWidth = 1280;
            PlayerSettings.defaultScreenHeight = 720;
            PlayerSettings.resizableWindow = true;

            Directory.CreateDirectory(Path.GetDirectoryName(WindowsBuildPath)!);

            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = WindowsBuildPath,
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result == BuildResult.Succeeded)
            {
                Debug.Log($"[Ma Sói 3D] Build .exe THÀNH CÔNG! Đường dẫn: {Path.GetFullPath(WindowsBuildPath)} ({report.summary.totalSize / (1024 * 1024)} MB)");
                EditorUtility.RevealInFinder(WindowsBuildPath);
            }
            else
            {
                Debug.LogError($"[Ma Sói 3D] Build .exe thất bại: {report.summary.result}");
            }
        }

        [MenuItem("Ma Sói 3D/3. Open Test Runner (EditMode NUnit)", priority = 3)]
        public static void OpenTestRunner()
        {
            EditorApplication.ExecuteMenuItem("Window/General/Test Runner");
        }

        private static void EnsureFolder(string assetPath)
        {
            if (AssetDatabase.IsValidFolder(assetPath)) return;
            string parent = Path.GetDirectoryName(assetPath)!.Replace('\\', '/');
            string folderName = Path.GetFileName(assetPath);
            if (!AssetDatabase.IsValidFolder(parent)) EnsureFolder(parent);
            AssetDatabase.CreateFolder(parent, folderName);
        }

        private static void SetPrivateField(Object target, string fieldName, Object value)
        {
            var so = new SerializedObject(target);
            var prop = so.FindProperty(fieldName);
            if (prop != null)
            {
                prop.objectReferenceValue = value;
                so.ApplyModifiedPropertiesWithoutUndo();
            }
        }
    }
}
