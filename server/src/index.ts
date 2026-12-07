import 'dotenv/config';
import express from 'express';
import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';
import { GameEngine } from './gameEngine.js';
import { isWolfPackMember } from './roles.js';
import {
  emitFilteredVoicePeers,
  registerSocketHandlers,
} from './socketHandlers.js';
import { registerDebugRoutes } from './debugHandlers.js';

const PORT = Number(process.env.PORT) || 3001;
const rawOrigin = (process.env.CLIENT_ORIGIN || '*').trim();
const isWildcardOrigin = rawOrigin === '*';
const corsOrigin = isWildcardOrigin
  ? '*'
  : rawOrigin
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
const corsCredentials = !isWildcardOrigin;
const PUBLIC_URL_ADMIN_SECRET = (process.env.PUBLIC_URL_ADMIN_SECRET || '').trim();

function timingSafeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: corsOrigin, credentials: corsCredentials }));
app.use(express.json({ limit: '100kb' }));

const httpServer = createServer(app);
const io = new Server(httpServer, {
  maxHttpBufferSize: 64 * 1024,
  pingTimeout: 30000,
  pingInterval: 15000,
  cors: {
    origin: corsOrigin,
    credentials: corsCredentials,
  },
});

const roomManager = new RoomManager();

const gameEngine = new GameEngine({
  roomManager,
  onRoomState: (room, publicState) => {
    const isActiveGame = room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER';
    if (room.voicePeerIds.size > 0) {
      emitFilteredVoicePeers(io, room);
    }
    const needsPerViewerState =
      (room.settings.rules.hideExactRoleList && room.phase !== 'GAME_OVER') ||
      (room.voicePeerIds.size > 0 && isActiveGame);
    if (needsPerViewerState) {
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
  onReviveEffect: (room, effect) => {
    io.to(room.roomCode).emit('game:revive_effect', effect);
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
  onBotChat: (room, msg) => {
    room.chatHistory.push(msg);
    if (room.chatHistory.length > 150) {
      room.chatHistory.shift();
    }
    if (msg.channel === 'WEREWOLF') {
      for (const wolf of room.players) {
        if (wolf.isAlive && isWolfPackMember(wolf) && wolf.socketId) {
          io.to(wolf.socketId).emit('chat:message', msg);
        }
      }
    } else {
      io.to(room.roomCode).emit('chat:message', msg);
    }
  },
});

let currentPublicUrl: string | null =
  (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').trim() || null;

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
  if (PUBLIC_URL_ADMIN_SECRET) {
    const authHeader = req.get('authorization') || '';
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const headerSecret = (req.get('x-admin-secret') || '').trim();
    const provided = bearer || headerSecret;
    if (!provided || !timingSafeSecretEqual(provided, PUBLIC_URL_ADMIN_SECRET)) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }
  } else {
    const remote = req.socket.remoteAddress || '';
    const clientIp = req.ip || '';
    const hasForwarded = Boolean(req.get('x-forwarded-for'));
    const isLocal =
      !hasForwarded && isLoopbackAddress(remote) && isLoopbackAddress(clientIp);
    if (!isLocal) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }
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

registerDebugRoutes(app, io, roomManager, gameEngine);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDistDir)) {
  app.use(
    express.static(clientDistDir, {
      setHeaders: (res, filePath) => {
        const normalized = filePath.replace(/\\/g, '/');
        if (normalized.endsWith('/manifest.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        } else if (normalized.endsWith('/index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (normalized.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (
          normalized.includes('/models/') ||
          normalized.includes('/audio/') ||
          normalized.includes('/images/')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/socket.io') ||
      req.path.startsWith('/api/') ||
      req.path === '/health'
    ) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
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
