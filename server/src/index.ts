import 'dotenv/config';
import express from 'express';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import { GameEngine } from './gameEngine.js';
import { registerSocketHandlers } from './socketHandlers.js';

const PORT = Number(process.env.PORT) || 3001;
const rawOrigin = (process.env.CLIENT_ORIGIN || '*').trim();
const corsOrigin =
  rawOrigin === '*'
    ? true
    : rawOrigin
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});

const roomManager = new RoomManager();

const gameEngine = new GameEngine({
  roomManager,
  onRoomState: (room, publicState) => {
    if (room.settings.rules.hideExactRoleList && room.phase !== 'GAME_OVER') {
      for (const p of room.players) {
        if (!p.isBot && p.socketId) {
          io.to(p.socketId).emit(
            'room:state',
            roomManager.getPublicRoomState(room, p.id)
          );
        }
      }
      return;
    }
    io.to(room.roomCode).emit('room:state', publicState);
  },
  onPrivateState: (socketId, privateState) => {
    io.to(socketId).emit('game:private_state', privateState);
  },
  onSeerResult: (socketId, result) => {
    io.to(socketId).emit('night:seer_result', result);
  },
  onWolfSeerResult: (socketId, result) => {
    io.to(socketId).emit('night:wolf_seer_result', result);
  },
  onMediumResult: (socketId, result) => {
    io.to(socketId).emit('night:medium_result', result);
  },
  onDetectiveResult: (socketId, result) => {
    io.to(socketId).emit('night:detective_result', result);
  },
  onHunterShotEffect: (room, effect) => {
    io.to(room.roomCode).emit('game:hunter_shot_effect', effect);
  },
  onSystemMessage: (room, text) => {
    const msg = {
      id: randomUUID(),
      channel: 'SYSTEM' as const,
      senderId: null,
      senderName: 'Quản Trò',
      text,
      timestamp: Date.now(),
    };
    room.chatHistory.push(msg);
    if (room.chatHistory.length > 150) {
      room.chatHistory.shift();
    }
    io.to(room.roomCode).emit('chat:message', msg);
  },
});

let currentPublicUrl: string | null = null;

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'ma-soi-3d-server',
    rooms: roomManager.getRoomCount(),
    uptime: Math.round(process.uptime()),
    publicUrl: currentPublicUrl,
  });
});

app.get('/api/public-url', (_req, res) => {
  res.status(200).json({ publicUrl: currentPublicUrl });
});

app.post('/api/public-url', (req, res) => {
  const remote = req.socket.remoteAddress || '';
  const isLocal =
    remote === '127.0.0.1' ||
    remote === '::1' ||
    remote === '::ffff:127.0.0.1';
  if (!isLocal) {
    res.status(403).json({ ok: false, error: 'Forbidden' });
    return;
  }

  const raw = req.body?.publicUrl;
  if (raw === null || raw === '') {
    currentPublicUrl = null;
    res.status(200).json({ ok: true, publicUrl: currentPublicUrl });
    return;
  }

  if (typeof raw !== 'string' || !/^https:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(raw.trim())) {
    res.status(400).json({ ok: false, error: 'Invalid publicUrl' });
    return;
  }

  currentPublicUrl = raw.trim();
  res.status(200).json({ ok: true, publicUrl: currentPublicUrl });
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/socket.io') ||
      req.path.startsWith('/api/') ||
      req.path === '/health'
    ) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).json({ message: 'Ma Sói 3D Online Server v2 is running!' });
  });
}

registerSocketHandlers(io, roomManager, gameEngine);

httpServer.listen(PORT, () => {
  console.log(`[Ma Soi 3D Server] Listening on http://localhost:${PORT}`);
});
