import { DurableObject } from 'cloudflare:workers';
import type { Lobby } from './lobby.ts';
import {
  CLOSE_REJECTED,
  CLOSE_REPLACED,
  parseClientMessage,
  type ClientMessage,
  type RejectReason,
  type RoomSummary,
  type ServerMessage,
  type TimerView,
} from '../shared/protocol.ts';
import type { SeatedPlayer } from '../shared/seating.ts';
import { GAMES, type GameId } from '../shared/games.ts';
import { bindGame, createGameTable, type GameTable } from './games.ts';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  LOBBY: DurableObjectNamespace<Lobby>;
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
}

export const LOBBY_NAME = 'main';

interface Timer {
  step: string;
  endsAt: number;
  total: number;
}

interface RoomState {
  code: string;
  listed: boolean;
  table: GameTable;
  timer: Timer | null;
}

const IDLE_ROOM_MS = 6 * 60 * 60 * 1000;
const EMOTE_COOLDOWN_MS = 1_500;
const MAX_MESSAGE_LENGTH = 16_384;
const STORAGE_KEY = 'room:v3';

export class Room extends DurableObject<Env> {
  private state: RoomState | null = null;
  private publishedSummary: string | undefined;
  private readonly lastEmoteAt = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<RoomState>(STORAGE_KEY)) ?? null;
      if (this.state) this.state.table.game ??= 'holdem';
      for (const player of this.state?.table.players ?? []) {
        if (this.socketsOf(player).length > 0) continue;
        player.disconnectedAt ??= Date.now();
        player.voice = 'off';
      }
    });
  }

  async create(code: string, listed: boolean, game: GameId): Promise<boolean> {
    if (this.state) return false;
    this.state = { code, listed, table: createGameTable(game), timer: null };
    await this.commit(this.state);
    return true;
  }

  hasConnectedPlayer(token: string): boolean {
    const players = this.state?.table.players ?? [];
    return players.some((player) => player.token === token && player.disconnectedAt === null);
  }

  async refreshListing(code: string): Promise<void> {
    if (!this.state) {
      await this.env.LOBBY.getByName(LOBBY_NAME).remove(code);
      return;
    }
    this.publishedSummary = undefined;
    await this.publish(this.state);
  }

  override async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_LENGTH) return;
    const message = parseClientMessage(raw);
    if (!message) return;
    if (!this.state) {
      this.reject(socket, 'not_found');
      return;
    }

    if (message.type === 'join') {
      if (!this.join(this.state.table, socket, message)) return;
    } else {
      const player = this.playerOf(this.state.table, socket);
      if (!player) return;
      if (message.type === 'emote' || message.type === 'signal') {
        this.relay(this.state.table, player, message);
        return;
      }
      this.handle(this.state.table, player, message);
    }
    await this.commit(this.state);
  }

  override async webSocketClose(socket: WebSocket): Promise<void> {
    await this.disconnect(socket);
  }

  override async webSocketError(socket: WebSocket): Promise<void> {
    await this.disconnect(socket);
  }

  override async alarm(): Promise<void> {
    if (!this.state) {
      await this.ctx.storage.deleteAll();
      return;
    }
    const { table, timer } = this.state;

    if (!timer) {
      if (table.players.every((player) => player.disconnectedAt !== null)) {
        await this.publish(this.state);
        this.state = null;
        await this.ctx.storage.deleteAll();
        return;
      }
    } else if (Date.now() >= timer.endsAt) {
      bindGame(table).expire();
      this.state.timer = null;
    }
    await this.commit(this.state);
  }

  private join(
    table: GameTable,
    socket: WebSocket,
    { name, token }: Extract<ClientMessage, { type: 'join' }>,
  ): boolean {
    const returning = token && bindGame(table).seated().find((player) => player.token === token);
    if (returning) {
      for (const other of this.socketsOf(returning)) {
        if (other !== socket) other.close(CLOSE_REPLACED, 'replaced');
      }
      returning.disconnectedAt = null;
      returning.away = false;
      returning.timeouts = 0;
      returning.voice = 'off';
      this.attach(socket, returning);
      bindGame(table).resume(returning);
      return true;
    }
    if (!name) {
      this.reject(socket, 'session_expired');
      return false;
    }
    if (this.playerOf(table, socket)) return false;

    if (table.players.length >= GAMES[table.game].capacity) this.evictLongestDisconnected(table);
    const player = bindGame(table).seat({ id: crypto.randomUUID(),
      token: crypto.randomUUID(),
      name,
    });
    if (!player) {
      this.reject(socket, 'full');
      return false;
    }
    this.attach(socket, player);
    return true;
  }

  private handle(
    table: GameTable,
    player: SeatedPlayer,
    message: Exclude<ClientMessage, { type: 'join' | 'emote' | 'signal' }>,
  ): void {
    switch (message.type) {
      case 'start':
        if (table.phase === 'lobby') bindGame(table).start();
        break;
      case 'act':
      case 'play':
      case 'pass':
        if (bindGame(table).act(player, message)) {
          player.away = false;
          player.timeouts = 0;
        }
        break;
      case 'back':
        player.away = false;
        player.timeouts = 0;
        bindGame(table).resume(player);
        break;
      case 'voice':
        player.voice = message.state;
        break;
      case 'leave':
        bindGame(table).remove(player);
        for (const socket of this.socketsOf(player)) {
          socket.serializeAttachment(null);
          socket.close(1000, 'left');
        }
        break;
    }
  }

  private relay(
    table: GameTable,
    player: SeatedPlayer,
    message: Extract<ClientMessage, { type: 'emote' | 'signal' }>,
  ): void {
    if (message.type === 'signal') {
      const recipient = table.players.find((other) => other.id === message.to);
      if (!recipient) return;
      for (const socket of this.socketsOf(recipient)) {
        this.send(socket, { type: 'signal', from: player.id, data: message.data });
      }
      return;
    }
    const now = Date.now();
    if (now - (this.lastEmoteAt.get(player.id) ?? 0) < EMOTE_COOLDOWN_MS) return;
    this.lastEmoteAt.set(player.id, now);
    for (const socket of this.ctx.getWebSockets()) {
      if (!this.playerOf(table, socket)) continue;
      this.send(socket, { type: 'emote', playerId: player.id, emote: message.emote });
    }
  }

  private async disconnect(socket: WebSocket): Promise<void> {
    if (!this.state) return;
    const player = this.playerOf(this.state.table, socket);
    if (!player || this.socketsOf(player).some((other) => other !== socket)) return;
    player.disconnectedAt = Date.now();
    player.voice = 'off';
    await this.commit(this.state);
  }

  private evictLongestDisconnected(table: GameTable): void {
    const [candidate] = table.players
      .filter((player) => player.disconnectedAt !== null)
      .filter((player) => bindGame(table).isSpectating(player))
      .sort((a, b) => (a.disconnectedAt ?? 0) - (b.disconnectedAt ?? 0));
    if (candidate) bindGame(table).remove(candidate);
  }

  private attach(socket: WebSocket, player: SeatedPlayer): void {
    socket.serializeAttachment(player.id);
    this.send(socket, { type: 'joined', token: player.token });
  }

  private playerOf(table: GameTable, socket: WebSocket): SeatedPlayer | undefined {
    const id: unknown = socket.deserializeAttachment();
    return table.players.find((player) => player.id === id);
  }

  private socketsOf(player: SeatedPlayer): WebSocket[] {
    return this.ctx
      .getWebSockets()
      .filter(
        (socket) =>
          socket.readyState === WebSocket.OPEN && socket.deserializeAttachment() === player.id,
      );
  }

  private send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  private reject(socket: WebSocket, reason: RejectReason): void {
    this.send(socket, { type: 'rejected', reason });
    socket.close(CLOSE_REJECTED, reason);
  }

  private nextTimer({ table, timer }: RoomState): Timer | null {
    const game = bindGame(table);
    const step = game.step();
    if (timer?.step === step) return timer;
    const total = game.duration();
    return total === null ? null : { step, endsAt: Date.now() + total, total };
  }

  private async commit(state: RoomState): Promise<void> {
    state.timer = this.nextTimer(state);
    await this.ctx.storage.put(STORAGE_KEY, state);
    await this.ctx.storage.setAlarm(state.timer?.endsAt ?? Date.now() + IDLE_ROOM_MS);
    this.broadcast(state);
    this.ctx.waitUntil(this.publish(state));
  }

  private async publish({ code, listed, table }: RoomState): Promise<void> {
    if (!listed) return;
    const summary: RoomSummary = {
      code,
      game: table.game,
      players: bindGame(table)
        .seated()
        .filter((player) => player.disconnectedAt === null)
        .map((player) => player.name),
      playing: table.phase !== 'lobby',
      roundNumber: table.roundNumber,
    };
    const serialized = JSON.stringify(summary);
    if (serialized === this.publishedSummary) return;

    this.publishedSummary = serialized;
    const lobby = this.env.LOBBY.getByName(LOBBY_NAME);
    try {
      if (summary.players.length > 0) await lobby.publish(summary);
      else await lobby.remove(code);
    } catch (error) {
      this.publishedSummary = undefined;
      console.error('Failed to update the lobby', { code, error });
    }
  }

  private broadcast({ table, timer }: RoomState): void {
    const timerView: TimerView | null = timer && {
      remaining: Math.max(0, timer.endsAt - Date.now()),
      total: timer.total,
    };
    for (const socket of this.ctx.getWebSockets()) {
      const player = this.playerOf(table, socket);
      if (player) this.send(socket, { type: 'table', view: bindGame(table).view(player.id, timerView) });
    }
  }
}
