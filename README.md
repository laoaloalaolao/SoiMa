# 🐺 Ma Sói 3D Online — Đêm Lửa Trại

Tựa game **Ma Sói 3D chơi Online thời gian thực** trên trình duyệt, xây dựng bằng **React + Three.js (React Three Fiber / Drei) + Tailwind CSS** ở Frontend và **Node.js + Express + Socket.io** ở Backend. Toàn bộ đồ họa 3D low-poly (rừng thông, nhà gỗ, đống lửa trại lập lòe, nhân vật ngồi quanh khúc gỗ, hồn ma bay lơ lửng) được dựng hoàn toàn bằng hình học Three.js nên cực nhẹ, mượt trên cả máy tính lẫn điện thoại và không cần tải file `.glb` bên ngoài.

---

## 1. Cấu trúc thư mục

```text
Uno/
├── README.md
├── .gitignore
├── server/                             # Backend Node.js + Express + Socket.io
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── index.js                    # Khởi tạo Express, CORS, /health, Socket.io
│       ├── constants.js                # Vai trò, pha game, cài đặt mặc định, màu/mũ
│       ├── roomManager.js              # Tạo/vào phòng (mã 5 ký tự), đổi host, Bot thử nghiệm
│       ├── gameEngine.js               # State machine chống gian lận, thứ tự đêm, vote, thắng/thua
│       ├── socketHandlers.js           # Xử lý sự kiện Socket.io, phân kênh chat, WebRTC signaling
│       └── test/
│           └── gameEngine.test.js      # Bộ kiểm thử tự động luật chơi & chống gian lận
└── client/                             # Frontend React + Vite + Three.js (R3F) + Tailwind
    ├── package.json
    ├── index.html
    ├── vite.config.ts
    ├── tsconfig.json
    ├── tailwind.config.js
    ├── vercel.json                     # SPA rewrite cho Vercel
    ├── .env.example
    └── src/
        ├── main.tsx
        ├── index.css                   # Tailwind + hiệu ứng lật thẻ 3D
        ├── App.tsx                     # Điều phối Socket.io, Lobby, 3D Scene, HUD, Chat
        ├── types/game.ts               # Hợp đồng TypeScript dùng chung
        ├── config/constants.ts         # Metadata vai trò, pha game, bảng màu áo & mũ
        ├── services/
        │   ├── socket.ts               # Singleton Socket.io client
        │   └── webrtcStub.ts           # Khung sẵn sàng tích hợp WebRTC Voice Chat
        └── components/
            ├── scene/
            │   ├── VillageEnvironment.tsx  # Rừng thông, nhà gỗ, lửa trại lập lòe, trăng sao, ngày/đêm
            │   ├── PlayerAvatar3D.tsx      # Nhân vật 3D ngồi khúc gỗ, 6 kiểu mũ, hiệu ứng hồn ma
            │   └── CampfireScene.tsx       # Canvas R3F, camera xoay tự do ban ngày / cúi đầu ngủ ban đêm
            ├── lobby/
            │   ├── AvatarPreview3D.tsx     # Xem trước nhân vật 3D xoay trong phòng chờ
            │   └── LobbyScreen.tsx         # Tạo/vào phòng, tùy chỉnh ngoại hình, cài đặt vai trò & Bot
            └── game/
                ├── RoleCardReveal.tsx      # Hiệu ứng lật thẻ 3D khi phát bài
                ├── GameHUD.tsx             # Đồng hồ, chọn mục tiêu 3D/mobile, bảng Phù Thủy, Voice mic
                ├── ChatPanel.tsx           # Chat đa kênh: Làng / Bầy Sói / Hồn Ma
                └── GameOverModal.tsx       # Tổng kết trận đấu & chơi ván mới
```

---

## 2. Hướng dẫn cài đặt & chạy thử Local

### Yêu cầu
- **Node.js >= 20** và **npm**

### Bước 1: Cài đặt thư viện
Mở 2 cửa sổ Terminal:

**Terminal 1 (Backend):**
```bash
cd server
npm install
npm run dev
```
Server chạy tại: `http://localhost:3001` (kiểm tra sức khỏe tại `http://localhost:3001/health`).

**Terminal 2 (Frontend):**
```bash
cd client
npm install
npm run dev
```
Frontend chạy tại: `http://localhost:5173`.

### Bước 2: Chạy thử với nhiều tab trình duyệt
1. Mở `http://localhost:5173` ở **Tab 1**, nhập tên, tùy chỉnh màu áo/mũ và bấm **Tạo Phòng Mới**.
2. Bấm **Sao chép link mời** (hoặc mã phòng 5 ký tự).
3. Mở thêm các tab (hoặc cửa sổ ẩn danh) dán link mời để vào chung phòng.
4. **Mẹo test nhanh một mình:** Trong phòng chờ, Chủ phòng có nút **"Thêm Bot (Thử nghiệm)"** để thêm nhanh đủ 5–12 người chơi mà không cần mở 5 tab!
5. Bấm **Bắt đầu game** để trải nghiệm toàn bộ vòng lặp: Lật thẻ vai trò -> Ban Đêm (Bảo Vệ -> Ma Sói -> Phù Thủy -> Tiên Tri) -> Trời Sáng -> Thảo Luận -> Bỏ Phiếu Treo Cổ -> Tổng Kết.

### Chạy kiểm thử tự động Backend
```bash
cd server
npm test
```

---

## 3. Hướng dẫn Deploy Miễn Phí (Gửi link cho bạn bè chơi ngay)

Đẩy toàn bộ thư mục dự án này lên một repository **GitHub**, sau đó làm theo 2 bước sau:

### Bước 1: Deploy Backend miễn phí lên Render (hoặc Railway)
1. Truy cập [render.com](https://render.com) -> **New +** -> **Web Service** -> chọn repo GitHub của bạn.
2. Cấu hình:
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
3. Thêm biến môi trường (**Environment Variables**):
   - `CLIENT_ORIGIN`: `*` *(sau khi có domain Vercel ở Bước 2, bạn có thể đổi thành `https://ten-app-cua-ban.vercel.app` để bảo mật hơn)*.
4. Bấm **Create Web Service** và chờ deploy xong. Copy URL backend (ví dụ: `https://ma-soi-3d-server.onrender.com`).

> *(Thay thế bằng Railway)*: Tạo dự án mới trên [railway.app](https://railway.app), chọn **Root Directory** = `server`, Railway tự chạy `npm start` và cấp domain HTTPS tự động.

### Bước 2: Deploy Frontend miễn phí lên Vercel
1. Truy cập [vercel.com](https://vercel.com) -> **Add New...** -> **Project** -> chọn repo GitHub của bạn.
2. Cấu hình:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Thêm biến môi trường (**Environment Variables**):
   - `VITE_SERVER_URL` = URL Backend Render/Railway ở Bước 1 (ví dụ: `https://ma-soi-3d-server.onrender.com` — không có dấu `/` ở cuối).
4. Bấm **Deploy**! Sau ~1 phút bạn sẽ nhận được link web (ví dụ `https://ma-soi-3d.vercel.app`) để gửi ngay cho bạn bè cùng vào chơi!
