import { DurableObject } from 'cloudflare:workers';
import type { Lobby } from './lobby.ts';
import {
  CLOSE_REJECTED,
  CLOSE_REPLACED,
  parseClientMessage,
  type ChatMessage,
  type ClientMessage,
  type RejectedPasskey,
  type RejectReason,
  type RoomSummary,
  type ServerMessage,
  type TimerView,
} from '../shared/protocol.ts';
import type { Difficulty } from '../shared/difficulty.ts';
import {
  isConnected,
  isPresent,
  seatsTaken,
  spareBot,
  takeOver,
  type SeatedPlayer,
} from '../shared/seating.ts';
import type { EmoteId } from '../shared/emotes.ts';
import { GAMES } from '../shared/games.ts';
import { seatLimit, type GameSetup } from '../shared/settings.ts';
import { bindGame, configure, createGameTable, type GameTable } from './games.ts';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  LOBBY: DurableObjectNamespace<Lobby>;
  TURN_USERNAME?: string;
  TURN_PASSWORD?: string;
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
  setup: GameSetup;
  passkey: string | null;
  bots: BotSetup | null;
}

interface RoomState {
  code: string;
  listed: boolean;
  hostId: string | null;
  passkey: string | null;
  table: GameTable;
  timer: Timer | null;
  chat: ChatMessage[];
}

const IDLE_ROOM_MS = 6 * 60 * 60 * 1000;
const MAX_DISCONNECT_MS = 20_000;
const PASSKEY_ATTEMPTS = 5;
const PASSKEY_LOCK_MS = 60_000;
const LEAVER_BOT_LEVEL: Difficulty = 'medium';
const BOT_NAMES = ['Ucok', 'Siti', 'Bambang', 'Dewi', 'Asep', 'Yuni', 'Gatot', 'Rini', 'Tono'];
const BOT_TAUNTS: EmoteId[] = ['laugh', 'weak', 'scared', 'cool', 'hurry', 'luck'];
const BIG_TAUNT_CHANCE = 0.7;
const TAUNT_CHANCE = 0.05;
const EMOTE_COOLDOWN_MS = 1_500;
const CHAT_COOLDOWN_MS = 500;
const CHAT_HISTORY = 50;
const MAX_MESSAGE_LENGTH = 16_384;
const STORAGE_KEY = 'room:v5';

function isBigMove(table: GameTable): boolean {
  switch (table.game) {
    case 'holdem':
      return table.lastEvent?.move === 'allin';
    case 'banting':
      return table.lastEvent?.kind === 'bomb';
    case 'honesty':
      return !table.pending && Boolean(table.questions.at(-1)?.completedRank);
  }
}

export class Room extends DurableObject<Env> {
  private state: RoomState | null = null;
  private publishedSummary: string | undefined;
  private readonly wrongPasskeys = new Map<string, { count: number; lastAt: number }>();
  private readonly lastEmoteAt = new Map<string, number>();
  private readonly lastChatAt = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<RoomState>(STORAGE_KEY)) ?? null;
      for (const player of this.state?.table.players ?? []) {
        if (player.bot || this.socketsOf(player).length > 0) continue;
        player.disconnectedAt ??= Date.now();
        player.voice = 'off';
      }
    });
  }

  async create(code: string, { setup, passkey, bots }: RoomSetup): Promise<boolean> {
    if (this.state) return false;
    const table = createGameTable(setup);
    this.state = { code, listed: !bots, hostId: null, passkey, table, timer: null, chat: [] };
    for (let index = 0; bots && index < bots.count; index++) this.seatBot(table, bots.difficulty);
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
      if (message.type === 'chat') {
        await this.sendChat(this.state, player, message.text);
        return;
      }
      if (message.type === 'emote' || message.type === 'signal') {
        this.relay(this.state.table, player, message);
        return;
      }
      this.handle(this.state, player, message);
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
    const hasRemoved = this.removeDisconnected(this.state);

    if (!timer) {
      if (!hasRemoved && !table.players.some(isConnected)) {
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
    state: RoomState,
    socket: WebSocket,
    { name, token, passkey }: Extract<ClientMessage, { type: 'join' }>,
  ): boolean {
    const { table, passkey: expectedPasskey } = state;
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
      this.restartTurn(state, returning);
      return true;
    }
    if (token) {
      this.reject(socket, 'removed');
      return false;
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

    const player = this.claimSeat(state, name);
    if (!player) {
      this.reject(socket, 'full');
      return false;
    }
    state.hostId ??= player.id;
    this.attach(socket, player);
    const isFirstVisit = table.phase === 'lobby' && table.roundNumber === 0;
    if (isFirstVisit && !state.listed) bindGame(table).start();
    return true;
  }

  private claimSeat({ table, listed }: RoomState, name: string): SeatedPlayer | null {
    const game = bindGame(table);
    const seated = game.seated();
    const taken = seatsTaken(seated);
    const bot =
      listed && taken >= GAMES[table.game].minPlayers ? spareBot(seated) : undefined;
    if (!bot && taken >= seatLimit(table)) return null;
    return game.seat({
      id: crypto.randomUUID(),
      token: crypto.randomUUID(),
      name,
      takesBotSeat: Boolean(bot),
    });
  }

  private restartTurn(state: RoomState, player: SeatedPlayer): void {
    if (state.table.turnId === player.id) state.timer = null;
  }

  private botName(table: GameTable): string {
    const taken = new Set(table.players.map(({ name }) => name));
    return BOT_NAMES.find((name) => !taken.has(name)) ?? 'Bot';
  }

  private seatBot(table: GameTable, bot: Difficulty): void {
    const identity = { id: crypto.randomUUID(), token: crypto.randomUUID() };
    bindGame(table).seat({ ...identity, name: this.botName(table), bot });
  }

  private hostOf({ hostId, table }: RoomState): SeatedPlayer | undefined {
    const humans = table.players.filter(isConnected);
    return humans.find(({ id }) => id === hostId) ?? humans[0];
  }

  private leaveTable(state: RoomState, player: SeatedPlayer): void {
    const { table } = state;
    if (state.hostId === player.id) {
      state.hostId = table.players.find((other) => other !== player && !other.bot)?.id ?? null;
    }
    const hasOtherHumans = table.players.some((other) => other !== player && !other.bot);
    const isSeated = table.phase !== 'lobby' && !player.takesBotSeat;
    if (table.game === 'banting' && isSeated && hasOtherHumans) {
      const token = crypto.randomUUID();
      takeOver(player, { token, name: this.botName(table), bot: LEAVER_BOT_LEVEL });
    } else {
      bindGame(table).remove(player);
    }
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
    state: RoomState,
    player: SeatedPlayer,
    message: Exclude<ClientMessage, { type: 'join' | 'emote' | 'signal' | 'chat' }>,
  ): void {
    const { table } = state;
    switch (message.type) {
      case 'configure':
        if (this.hostOf(state) === player) configure(table, message.settings);
        break;
      case 'addBot':
        if (
          this.hostOf(state) === player &&
          state.listed &&
          seatsTaken(bindGame(table).seated()) < seatLimit(table)
        ) {
          this.seatBot(table, message.difficulty);
        }
        break;
      case 'removeBot': {
        const bot = table.players.find(({ id, bot }) => bot && id === message.playerId);
        if (!bot || this.hostOf(state) !== player || !state.listed) break;
        const newcomer = table.players.find(({ takesBotSeat }) => takesBotSeat);
        if (newcomer) newcomer.takesBotSeat = false;
        bindGame(table).remove(bot);
        break;
      }
      case 'start':
        if (table.phase === 'lobby' && this.hostOf(state) === player) bindGame(table).start();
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
        this.restartTurn(state, player);
        break;
      case 'voice':
        player.voice = message.state;
        break;
      case 'leave':
        for (const socket of this.socketsOf(player)) {
          socket.serializeAttachment(null);
          socket.close(1000, 'left');
        }
        this.leaveTable(state, player);
        break;
    }
  }

  private async sendChat(state: RoomState, player: SeatedPlayer, text: string): Promise<void> {
    const now = Date.now();
    if (now - (this.lastChatAt.get(player.id) ?? 0) < CHAT_COOLDOWN_MS) return;
    this.lastChatAt.set(player.id, now);
    const message = { id: crypto.randomUUID(), playerId: player.id, name: player.name, text };
    state.chat = [...state.chat, message].slice(-CHAT_HISTORY);
    this.sendToPlayers(state.table, { type: 'chat', message });
    await this.ctx.storage.put(STORAGE_KEY, state);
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
    this.sendToPlayers(table, { type: 'emote', playerId: player.id, emote: message.emote });
  }

  private sendToPlayers(table: GameTable, message: ServerMessage): void {
    for (const socket of this.ctx.getWebSockets()) {
      if (this.playerOf(table, socket)) this.send(socket, message);
    }
  }

  private maybeTaunt(table: GameTable, bot: SeatedPlayer): void {
    if (Math.random() > (isBigMove(table) ? BIG_TAUNT_CHANCE : TAUNT_CHANCE)) return;
    const emote = BOT_TAUNTS[Math.floor(Math.random() * BOT_TAUNTS.length)];
    if (emote) this.sendToPlayers(table, { type: 'emote', playerId: bot.id, emote });
  }

  private async disconnect(socket: WebSocket): Promise<void> {
    if (!this.state) return;
    const player = this.playerOf(this.state.table, socket);
    if (!player || this.socketsOf(player).some((other) => other !== socket)) return;
    player.disconnectedAt = Date.now();
    player.voice = 'off';
    await this.commit(this.state);
  }

  private disconnectedPlayers({ table, listed }: RoomState) {
    if (!listed) return [];
    const game = bindGame(table);
    return game
      .seated()
      .filter((player) => game.canRemove(player))
      .flatMap((player) =>
        player.disconnectedAt === null
          ? []
          : [{ player, removeAt: player.disconnectedAt + MAX_DISCONNECT_MS }],
      );
  }

  private removeDisconnected(state: RoomState): boolean {
    const now = Date.now();
    const expired = this.disconnectedPlayers(state).filter(({ removeAt }) => removeAt <= now);
    for (const { player } of expired) this.leaveTable(state, player);
    return expired.length > 0;
  }

  private attach(socket: WebSocket, player: SeatedPlayer): void {
    socket.serializeAttachment(player.id);
    this.send(socket, {
      type: 'joined',
      token: player.token,
      passkey: this.state?.passkey ?? null,
      chat: this.state?.chat ?? [],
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
    const needsHuman = table.game !== 'holdem' || table.players.some(({ bot }) => bot);
    if (needsHuman && !table.players.some((player) => !player.bot && isPresent(player))) return null;
    const game = bindGame(table);
    const step = game.step();
    if (timer?.step === step) return timer;
    const total = game.duration();
    return total === null ? null : { step, endsAt: Date.now() + total, total };
  }

  private async commit(state: RoomState): Promise<void> {
    state.timer = this.nextTimer(state);
    await this.ctx.storage.put(STORAGE_KEY, state);
    const removals = this.disconnectedPlayers(state).map(({ removeAt }) => removeAt);
    const nextStep = state.timer?.endsAt ?? Date.now() + IDLE_ROOM_MS;
    await this.ctx.storage.setAlarm(Math.min(nextStep, ...removals));
    this.broadcast(state);
    this.ctx.waitUntil(this.publish(state));
  }

  private async publish({ code, listed, passkey, table }: RoomState): Promise<void> {
    if (!listed) return;
    const seated = bindGame(table).seated();
    const summary: RoomSummary = {
      code,
      game: table.game,
      players: seated.filter(isConnected).map(({ name }) => name),
      botCount: seated.filter(({ bot }) => bot).length,
      capacity: seatLimit(table),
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

  private broadcast(state: RoomState): void {
    const { listed, table, timer } = state;
    const access = { hostId: this.hostOf(state)?.id ?? null, isSolo: !listed };
    const timerView: TimerView | null = timer && {
      remaining: Math.max(0, timer.endsAt - Date.now()),
      total: timer.total,
    };
    for (const socket of this.ctx.getWebSockets()) {
      const player = this.playerOf(table, socket);
      if (!player) continue;
      this.send(socket, { type: 'table', view: bindGame(table).view(player.id, timerView), access });
    }
  }
}
