# Ma Sói 3D Online — Unity 6 (URP, C#, NGO + Relay/LAN + Vivox)

Hướng dẫn hoàn chỉnh cấu hình **Scene**, **Unity Gaming Services (UGS)** trên Unity Dashboard, chạy **Unit Test NUnit**, và **Build đóng gói `.exe`** để chơi ngay cùng bạn bè (Online không cần thuê server hoặc LAN không cần Internet).

---

## 1. Cấu trúc thư mục `unity-port/`
- `Packages/manifest.json`: Unity 6 URP, NGO 2.1, Relay, Authentication, Vivox 16.5, Input System, uGUI (TMP), Test Framework.
- `Assets/_Project/Scripts/Core/` (`MaSoi3D.Core`): Logic thuần C# (`GameTypes.cs`, `GameConstants.cs`, `RoleRegistry.cs`, `DeathResolutionQueue.cs`, `RoleBalancer.cs`, `GameStateMachine.cs`) — đủ 15 vai trò, Luật phụ, Tự cân bằng `<10ms`, định tuyến Voice phía Server.
- `Assets/_Project/Scripts/Networking/` (`MaSoi3D.Networking`): `NetworkPayloads.cs`, `LanDiscoveryService.cs` (UDP 47777), `NetworkManagerController.cs` (Relay 6 ký tự + LAN Direct), `GameSessionNetworkBridge.cs` (NGO ServerRpc/ClientRpc).
- `Assets/_Project/Scripts/Voice/` (`MaSoi3D.Voice`): `VoiceSettingsModel.cs`, `VoiceParticipantRegistry.cs`, `VoiceChatManager.cs` (Vivox v16: `MainChannel` / `WolfChannel` / `GhostChannel`, Force Mute Pháp Sư Câm, PTT `V`, VAD, Mute `M`, Deafen, chỉnh âm lượng riêng từng người, tự fallback khi offline/LAN).
- `Assets/_Project/Scripts/Scene3D/` (`MaSoi3D.Scene3D`): `CampfireVillageBuilder.cs`, `PlayerAvatar3DController.cs` (Billboard sóng âm xanh + ổ khóa 3D + Hồn Ma), `SceneEffects3DController.cs` (Cặp Đôi + Tia bắn Thợ Săn), `CampfireCameraAndRaycaster.cs`, `CampfireSceneCoordinator.cs`.
- `Assets/_Project/Scripts/UI/` (`MaSoi3D.UI`): `LobbyRoleSetupUI.cs`, `VoiceSettingsUI.cs`, `LobbyScreenUI.cs`, `GameHudUI.cs`, `GameAppBootstrapper.cs`.
- `Assets/_Project/Editor/` (`MaSoi3D.Editor`): `MaSoi3DSceneSetupTool.cs` (tạo Scene & Build `.exe` chỉ bằng 1 click).
- `Assets/_Project/Tests/EditMode/` (`MaSoi3D.Tests.EditMode`): `RoleLogicTests.cs`, `RoleBalancerTests.cs`.

---

## 2. Mở dự án trong Unity 6
1. Cài **Unity Hub** và **Unity 6 (`6000.0.23f1` trở lên)** kèm module **Windows Build Support (IL2CPP hoặc Mono)**.
2. Trong Unity Hub → **Add → Add project from disk** → chọn thư mục `unity-port/`.
3. Chờ Unity tải các gói trong `Packages/manifest.json` (~1–2 phút).

---

## 3. Cấu hình Unity Dashboard (UGS) cho Relay & Vivox (Miễn phí)
> *(Nếu chỉ chơi **LAN cùng Wi-Fi**, bạn có thể bỏ qua bước này — game tự fallback sang `"Voice Chat tạm ngắt - Dùng khung Chat"` và chơi LAN bình thường!)*

1. Truy cập [https://cloud.unity.com](https://cloud.unity.com) → Tạo Project mới (VD: `MaSoi3D`).
2. Trong Unity Editor: mở **Edit → Project Settings → Services** → chọn Organization & Link tới Project `MaSoi3D`.
3. Trên Unity Dashboard, bật lần lượt 3 dịch vụ miễn phí (Free Tier):
   - **Authentication**: Bật **Anonymous** sign-in.
   - **Relay**: Bấm **Get Started / Enable** (cho phép Host tạo mã phòng 6 ký tự xuyên NAT mà không cần mở port router).
   - **Vivox Voice and Text Chat**: Bấm **Enable** → Unity 6 tự động đồng bộ Credentials vào project (Vivox v16 không cần tự viết server sinh token!).

---

## 4. Tạo Scene & Chạy Unit Test bằng 1 Click
1. Trên thanh menu Unity Editor, chọn:
   - **`Ma Sói 3D → 1. Auto-Create MainGame Scene (1-Click)`**
   - Tool tự động tạo `Assets/_Project/Scenes/MainGame.unity`, tạo Prefab `GameSessionBridge.prefab`, gắn sẵn toàn bộ Camera, NetworkManager, Vivox, CampfireWorld, Canvas UI và thêm Scene vào Build Settings!
2. Chạy bộ Unit Test NUnit:
   - Chọn **`Ma Sói 3D → 3. Open Test Runner (EditMode NUnit)`** → Tab **EditMode** → **Run All** để kiểm chứng toàn bộ 15 vai trò, Death Resolution Queue, Voice Routing và RoleBalancer (5–16 người + ca biên 2 Sói mạnh).

---

## 5. Build đóng gói file `.exe` (Windows 64-bit)
1. Chọn **`Ma Sói 3D → 2. Build Windows x64 (.exe)`** trên thanh menu Unity Editor.
2. Unity sẽ tự động cấu hình `Run In Background = true`, độ phân giải `1280×720` (có thể phóng to/toàn màn hình) và xuất ra thư mục:
   ```text
   unity-port/Builds/Windows/MaSoi3D.exe
   ```
3. **Cách gửi cho bạn bè chơi ngay:**
   - Nén toàn bộ thư mục `Builds/Windows/` thành file `MaSoi3D_Windows.zip` (giữ nguyên `MaSoi3D.exe`, `MaSoi3D_Data/`, `UnityPlayer.dll`, `MonoBleedingEdge/`).
   - Bạn bè giải nén và chạy `MaSoi3D.exe` → Cho phép Windows Firewall (nếu chơi LAN) & cấp quyền Micro → Nhập mã phòng 6 ký tự (Relay Online) hoặc bấm trực tiếp phòng LAN hiện ra!
