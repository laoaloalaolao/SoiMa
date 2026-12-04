import { io, Socket } from 'socket.io-client';
import type { RejoinSessionPayload, SessionJoinAck } from '../types/game';

function resolveServerUrl(): string {
  const envUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  if (envUrl) return envUrl;
  if (typeof window !== 'undefined') {
    if (window.location.port === '5173') {
      return 'http://localhost:3001';
    }
    return window.location.origin;
  }
  return 'http://localhost:3001';
}

export const SERVER_URL = resolveServerUrl();

const SESSION_STORAGE_KEY = 'ms3d_session_v1';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}

export function saveSessionCredentials(creds: RejoinSessionPayload): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(creds));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadSessionCredentials(): RejoinSessionPayload | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RejoinSessionPayload>;
    if (
      typeof parsed.roomCode === 'string' &&
      parsed.roomCode.trim() &&
      typeof parsed.playerId === 'string' &&
      parsed.playerId.trim() &&
      typeof parsed.sessionToken === 'string' &&
      parsed.sessionToken.trim()
    ) {
      return {
        roomCode: parsed.roomCode.trim().toUpperCase(),
        playerId: parsed.playerId,
        sessionToken: parsed.sessionToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSessionCredentials(): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function emitSocketAck<TPayload = Record<string, unknown>, TAck = SessionJoinAck>(
  event: string,
  payload: TPayload,
  cb?: (ack?: TAck) => void
): void {
  const socket = getSocket();
  socket.emit(event, payload, cb);
}

export function emitRejoinRoom(
  creds: RejoinSessionPayload,
  cb?: (ack?: SessionJoinAck) => void
): void {
  getSocket().emit('room:rejoin', creds, cb);
}
