import { DurableObject } from 'cloudflare:workers';
import type { Lobby } from './lobby.ts';
import {
  CLOSE_REJECTED,
  CLOSE_REPLACED,
  parseClientMessage,
  type ClientMessage,
  type RejectedPasskey,
  type RejectReason,
  type RoomSummary,
  type ServerMessage,
  type TimerView,
} from '../shared/protocol.ts';
import type { Difficulty } from '../shared/difficulty.ts';
import { isConnected, isPresent, type SeatedPlayer } from '../shared/seating.ts';
import type { EmoteId } from '../shared/emotes.ts';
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

export interface BotSetup {
  difficulty: Difficulty;
  count: number;
}

export interface RoomSetup {
  game: GameId;
  passkey: string | null;
  bots: BotSetup | null;
}

interface RoomState {
  code: string;
  listed: boolean;
  passkey: string | null;
  table: GameTable;
  timer: Timer | null;
}

const IDLE_ROOM_MS = 6 * 60 * 60 * 1000;
const PASSKEY_ATTEMPTS = 5;
const PASSKEY_LOCK_MS = 60_000;
const BOT_NAMES = ['Ucok', 'Siti', 'Bambang', 'Dewi', 'Asep', 'Yuni', 'Gatot', 'Rini', 'Tono'];
const BOT_TAUNTS: EmoteId[] = ['laugh', 'weak', 'scared', 'cool', 'hurry', 'luck'];
const BIG_TAUNT_CHANCE = 0.7;
const TAUNT_CHANCE = 0.05;
const EMOTE_COOLDOWN_MS = 1_500;
const MAX_MESSAGE_LENGTH = 16_384;
const STORAGE_KEY = 'room:v3';

function isBigMove(table: GameTable): boolean {
  switch (table.game) {
    case 'holdem':
      return table.lastEvent?.move === 'allin';
    case 'banting':
      return table.lastEvent?.kind === 'bomb';
    case 'honesty':
      return Boolean(table.questions.at(-1)?.completedRank);
  }
}

export class Room extends DurableObject<Env> {
  private state: RoomState | null = null;
  private publishedSummary: string | undefined;
  private readonly wrongPasskeys = new Map<string, { count: number; lastAt: number }>();
  private readonly lastEmoteAt = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<RoomState>(STORAGE_KEY)) ?? null;
      if (this.state) this.state.table.game ??= 'holdem';
      for (const player of this.state?.table.players ?? []) {
        if (player.bot || this.socketsOf(player).length > 0) continue;
        player.disconnectedAt ??= Date.now();
        player.voice = 'off';
      }
    });
  }

  async create(code: string, { game, passkey, bots }: RoomSetup): Promise<boolean> {
    if (this.state) return false;
    const table = createGameTable(game);
    this.state = { code, listed: !bots, passkey, table, timer: null };
    for (const name of BOT_NAMES.slice(0, bots?.count ?? 0)) {
      const identity = { id: crypto.randomUUID(), token: crypto.randomUUID(), name };
      bindGame(table).seat({ ...identity, bot: bots?.difficulty });
    }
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

  override async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [request.headers.get('CF-Connecting-IP') ?? 'local']);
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
      if (!this.join(this.state, socket, message)) return;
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
      if (!table.players.some(isConnected)) {
        await this.publish(this.state);
        this.state = null;
        await this.ctx.storage.deleteAll();
        return;
      }
    } else if (Date.now() >= timer.endsAt) {
      const bot = table.players.find(({ id, bot }) => bot && id === table.turnId);
      bindGame(table).expire();
      if (bot) this.maybeTaunt(table, bot);
      this.state.timer = null;
    }
    await this.commit(this.state);
  }

  private join(
    { table, passkey: expectedPasskey }: RoomState,
    socket: WebSocket,
    { name, token, passkey }: Extract<ClientMessage, { type: 'join' }>,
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
    const refusal = expectedPasskey && this.checkPasskey(socket, passkey, expectedPasskey);
    if (refusal) {
      this.reject(socket, refusal);
      return false;
    }
    if (!name) {
      this.reject(socket, 'session_expired');
      return false;
    }
    if (this.playerOf(table, socket)) return false;

    if (table.players.length >= GAMES[table.game].capacity) this.evictLongestDisconnected(table);
    const player = bindGame(table).seat({
      id: crypto.randomUUID(),
      token: crypto.randomUUID(),
      name,
    });
    if (!player) {
      this.reject(socket, 'full');
      return false;
    }
    this.attach(socket, player);
    const isFirstVisit = table.phase === 'lobby' && table.roundNumber === 0;
    if (isFirstVisit && table.players.some(({ bot }) => bot)) bindGame(table).start();
    return true;
  }

  private checkPasskey(
    socket: WebSocket,
    passkey: string | null,
    expected: string,
  ): RejectedPasskey | null {
    const [address = ''] = this.ctx.getTags(socket);
    const wrong = this.wrongPasskeys.get(address);
    const isRecent = wrong !== undefined && Date.now() - wrong.lastAt < PASSKEY_LOCK_MS;
    if (isRecent && wrong.count >= PASSKEY_ATTEMPTS) return 'passkey_locked';
    if (passkey === expected) {
      this.wrongPasskeys.delete(address);
      return null;
    }
    if (passkey === null) return 'passkey_required';
    this.wrongPasskeys.set(address, {
      count: (isRecent ? wrong.count : 0) + 1,
      lastAt: Date.now(),
    });
    return 'passkey_wrong';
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
      case 'ask':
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
    this.broadcastEmote(table, player, message.emote);
  }

  private broadcastEmote(table: GameTable, player: SeatedPlayer, emote: EmoteId): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (!this.playerOf(table, socket)) continue;
      this.send(socket, { type: 'emote', playerId: player.id, emote });
    }
  }

  private maybeTaunt(table: GameTable, bot: SeatedPlayer): void {
    if (Math.random() > (isBigMove(table) ? BIG_TAUNT_CHANCE : TAUNT_CHANCE)) return;
    const emote = BOT_TAUNTS[Math.floor(Math.random() * BOT_TAUNTS.length)];
    if (emote) this.broadcastEmote(table, bot, emote);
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
    this.send(socket, {
      type: 'joined',
      token: player.token,
      passkey: this.state?.passkey ?? null,
    });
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
    const hasBots = table.players.some(({ bot }) => bot);
    if (hasBots && !table.players.some((player) => !player.bot && isPresent(player))) return null;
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

  private async publish({ code, listed, passkey, table }: RoomState): Promise<void> {
    if (!listed) return;
    const summary: RoomSummary = {
      code,
      game: table.game,
      players: bindGame(table)
        .seated()
        .filter((player) => player.disconnectedAt === null)
        .map((player) => player.name),
      playing: table.phase !== 'lobby',
      isPrivate: Boolean(passkey),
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
