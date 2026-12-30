import {
  CLOSE_REJECTED,
  CLOSE_REPLACED,
  type ChatMessage,
  type ClientMessage,
  type RejectedPasskey,
  type RejectReason,
  type RoomAccess,
  type ServerMessage,
  type RoomView,
} from '../shared/protocol.ts';
import type { EmoteId } from '../shared/emotes.ts';
import { detectEvents, type GameEvent } from '../shared/gameEvents.ts';
import type { RoomEntry } from './navigation.ts';
import { clearToken, loadName, loadToken, saveToken } from './storage.ts';

export type RoomEvent =
  | { type: 'game'; events: GameEvent[]; view: RoomView }
  | { type: 'emote'; playerId: string; emote: EmoteId }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'signal'; from: string; data: string };

export type RoomSnapshot =
  | { status: 'needs_name' }
  | { status: 'connecting' }
  | { status: 'needs_passkey'; problem: RejectedPasskey }
  | { status: 'rejected'; reason: Exclude<RejectReason, 'session_expired' | 'removed' | RejectedPasskey> }
  | { status: 'replaced' }
  | { status: 'removed' }
  | {
      status: 'playing';
      view: RoomView;
      access: RoomAccess;
      revision: number;
      online: boolean;
      passkey: string | null;
      chat: ChatMessage[];
    };

const PING_INTERVAL_MS = 15_000;
const PONG_TIMEOUT_MS = 5_000;
const MAX_RETRY_MS = 8_000;
const MAX_CHAT_MESSAGES = 100;

function snapshotAfterRejection(reason: RejectReason): RoomSnapshot {
  switch (reason) {
    case 'session_expired':
      return { status: 'needs_name' };
    case 'removed':
      return { status: 'removed' };
    case 'passkey_required':
    case 'passkey_wrong':
    case 'passkey_locked':
      return { status: 'needs_passkey', problem: reason };
    case 'not_found':
    case 'full':
      return { status: 'rejected', reason };
  }
}

export class RoomConnection {
  private readonly code: string;
  private snapshot: RoomSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly eventListeners = new Set<(event: RoomEvent) => void>();
  private socket: WebSocket | null = null;
  private attempts = 0;
  private revision = 0;
  private retryTimer: number | undefined;
  private pingTimer: number | undefined;
  private pongTimer: number | undefined;

  private passkey: string | null;
  private chat: ChatMessage[] = [];

  constructor(code: string, { autoJoin = false, passkey = null }: RoomEntry) {
    this.code = code;
    this.passkey = passkey;
    const canJoin = loadToken(code) !== null || (autoJoin && loadName() !== '');
    this.snapshot = { status: canJoin ? 'connecting' : 'needs_name' };
  }

  readonly getSnapshot = (): RoomSnapshot => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  onEvent(listener: (event: RoomEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  resume(): void {
    document.addEventListener('visibilitychange', this.checkWhenVisible);
    window.addEventListener('pagehide', this.dropSocket);
    window.addEventListener('pageshow', this.reconnectWhenRestored);
    if (this.snapshot.status !== 'needs_name') this.connect();
  }

  suspend(): void {
    document.removeEventListener('visibilitychange', this.checkWhenVisible);
    window.removeEventListener('pagehide', this.dropSocket);
    window.removeEventListener('pageshow', this.reconnectWhenRestored);
    this.dropSocket();
  }

  connect(): void {
    this.dropSocket();
    if (this.snapshot.status !== 'playing') this.update({ status: 'connecting' });

    const origin = window.location.origin.replace(/^http/, 'ws');
    const socket = new WebSocket(`${origin}/api/rooms/${this.code}/socket`);
    this.socket = socket;
    socket.onopen = () => {
      this.send({
        type: 'join',
        name: loadName(),
        token: loadToken(this.code),
        passkey: this.passkey,
      });
      this.pingTimer = window.setInterval(this.ping, PING_INTERVAL_MS);
    };
    socket.onmessage = ({ data }: MessageEvent<string>) => {
      window.clearTimeout(this.pongTimer);
      if (data !== 'pong') this.receive(JSON.parse(data) as ServerMessage);
    };
    socket.onclose = ({ code }) => this.handleClose(code);
  }

  enterPasskey(passkey: string): void {
    this.passkey = passkey;
    this.connect();
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  async fetchIceServers(): Promise<RTCIceServer[]> {
    const response = await fetch(`/api/rooms/${this.code}/ice`, {
      headers: { Authorization: `Bearer ${loadToken(this.code)}` },
    });
    if (!response.ok) throw new Error(`ICE servers were refused with ${response.status}`);
    return (await response.json()) as RTCIceServer[];
  }

  leave(): void {
    this.send({ type: 'leave' });
    clearToken(this.code);
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case 'joined':
        this.attempts = 0;
        this.passkey = message.passkey;
        this.chat = message.chat;
        saveToken(this.code, message.token);
        break;
      case 'chat':
        this.chat = [...this.chat, message.message].slice(-MAX_CHAT_MESSAGES);
        if (this.snapshot.status === 'playing') this.update({ ...this.snapshot, chat: this.chat });
        this.emit(message);
        break;
      case 'emote':
      case 'signal':
        this.emit(message);
        break;
      case 'table': {
        const previous = this.snapshot.status === 'playing' ? this.snapshot.view : null;
        this.revision += 1;
        this.update({
          status: 'playing',
          view: message.view,
          access: message.access,
          revision: this.revision,
          online: true,
          passkey: this.passkey,
          chat: this.chat,
        });
        const events = previous ? detectEvents(previous, message.view) : [];
        if (events.length > 0) this.emit({ type: 'game', events, view: message.view });
        break;
      }
      case 'rejected':
        clearToken(this.code);
        this.update(snapshotAfterRejection(message.reason));
        break;
    }
  }

  private handleClose(code: number): void {
    this.dropSocket();
    if (code === CLOSE_REJECTED) return;
    if (code === CLOSE_REPLACED) {
      this.update({ status: 'replaced' });
      return;
    }
    if (this.snapshot.status === 'playing') this.update({ ...this.snapshot, online: false });
    const delay = Math.min(MAX_RETRY_MS, 500 * 2 ** this.attempts);
    this.attempts += 1;
    this.retryTimer = window.setTimeout(() => this.connect(), delay);
  }

  private readonly ping = (): void => {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    this.socket.send('ping');
    window.clearTimeout(this.pongTimer);
    this.pongTimer = window.setTimeout(() => this.handleClose(0), PONG_TIMEOUT_MS);
  };

  private readonly checkWhenVisible = (): void => {
    if (document.visibilityState !== 'visible') return;
    if (this.socket) this.ping();
    else if (this.retryTimer !== undefined) this.connect();
  };

  private readonly reconnectWhenRestored = ({ persisted }: PageTransitionEvent): void => {
    const canReconnect = this.snapshot.status === 'playing' || this.snapshot.status === 'connecting';
    if (persisted && canReconnect) this.connect();
  };

  private readonly dropSocket = (): void => {
    window.clearTimeout(this.retryTimer);
    window.clearInterval(this.pingTimer);
    window.clearTimeout(this.pongTimer);
    this.retryTimer = undefined;
    if (!this.socket) return;
    this.socket.onopen = null;
    this.socket.onmessage = null;
    this.socket.onclose = null;
    this.socket.close();
    this.socket = null;
  };

  private emit(event: RoomEvent): void {
    for (const listener of this.eventListeners) listener(event);
  }

  private update(snapshot: RoomSnapshot): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener();
  }
}
