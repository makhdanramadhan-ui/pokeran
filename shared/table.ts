import { evaluateHand, winningHand, type Card, type HandRank, type WinningHand } from './cards.ts';
import { DEFAULT_SETUPS, type HoldemSettings } from './settings.ts';
import { clockwise, isPresent, seatNewcomers, takeSeat, type Identity, type SeatedPlayer } from './seating.ts';

export const MIN_PLAYERS = 2;
export const BIG_BLINDS = [20, 40, 60, 100, 200, 400, 800, 1600, 3200, 6400] as const;
export const HANDS_PER_BLIND_LEVEL = 8;
export const ABSENCE_PENALTY = 100;
export const MAX_TIMEOUTS = 2;

export type Phase = 'lobby' | 'waiting' | 'betting' | 'runout' | 'result' | 'champion';
export type Street = 'preflop' | 'flop' | 'turn' | 'river';
export type Status = 'idle' | 'active' | 'folded' | 'allin';
export type Move = 'blind' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'fold' | 'leave';

export interface Player extends SeatedPlayer {
  chips: number;
  inRound: boolean;
  wentAllIn: boolean;
  left: boolean;
  status: Status;
  cards: Card[];
  bet: number;
  committed: number;
  actedAt: number | null;
  lastMove: Move | null;
}

export interface TableEvent {
  sequence: number;
  playerId: string;
  move: Move;
  amount: number;
}

export interface Winner {
  playerId: string;
  amount: number;
  hand: WinningHand | null;
}

export interface Table {
  game: 'holdem';
  settings: HoldemSettings;
  phase: Phase;
  street: Street;
  handNumber: number;
  roundNumber: number;
  roundRunning: boolean;
  handsInRound: number;
  bigBlind: number;
  championId: string | null;
  lastEvent: TableEvent | null;
  eventCount: number;
  buttonSeat: number;
  players: Player[];
  deck: Card[];
  board: Card[];
  currentBet: number;
  minRaise: number;
  turnId: string | null;
  winners: Winner[];
  showdown: boolean;
}

export type Action =
  | { kind: 'fold' }
  | { kind: 'check' }
  | { kind: 'call' }
  | { kind: 'raise'; to: number };

export interface Options {
  toCall: number;
  raise: { min: number; max: number } | null;
}

const NEXT_STREET: Record<Street, { street: Street; cards: number } | null> = {
  preflop: { street: 'flop', cards: 3 },
  flop: { street: 'turn', cards: 1 },
  turn: { street: 'river', cards: 1 },
  river: null,
};

export function createTable(settings: HoldemSettings = DEFAULT_SETUPS.holdem.settings): Table {
  return {
    game: 'holdem',
    settings,
    phase: 'lobby',
    street: 'preflop',
    handNumber: 0,
    roundNumber: 0,
    roundRunning: false,
    handsInRound: 0,
    bigBlind: BIG_BLINDS[0],
    championId: null,
    lastEvent: null,
    eventCount: 0,
    buttonSeat: -1,
    players: [],
    deck: [],
    board: [],
    currentBet: 0,
    minRaise: BIG_BLINDS[0],
    turnId: null,
    winners: [],
    showdown: false,
  };
}

export const isContender = (player: Player) =>
  player.status === 'active' || player.status === 'allin';

export const isReady = (player: Player) =>
  isPresent(player) && !player.left;

const isAlive = (player: Player) => player.inRound && player.chips > 0 && !player.left;

export const isHandRunning = (table: Table) =>
  table.phase === 'betting' || table.phase === 'runout';

export function changeStartingChips(table: Table, startingChips: number): void {
  table.settings.startingChips = startingChips;
  for (const player of table.players) player.chips = startingChips;
}

export const potOf = (table: Table) =>
  table.players.reduce((total, player) => total + player.committed, 0);

export function addPlayer(table: Table, identity: Identity): Player | null {
  const seated = takeSeat(table.players, identity);
  if (!seated) return null;
  const player: Player = {
    ...seated,
    chips: table.roundRunning ? 0 : table.settings.startingChips,
    inRound: false,
    wentAllIn: false,
    left: false,
    status: 'idle',
    cards: [],
    bet: 0,
    committed: 0,
    actedAt: null,
    lastMove: null,
  };
  table.players.push(player);
  table.players.sort((a, b) => a.seat - b.seat);
  if (table.phase === 'lobby' && !table.roundRunning) seatWaitingPlayers(table);
  return player;
}

function seatWaitingPlayers(table: Table): void {
  seatNewcomers(table, {
    canReplace: (bot) => !table.roundRunning || isAlive(bot),
    inherit(newcomer, bot) {
      newcomer.chips = Math.min(bot.chips, table.settings.startingChips);
      newcomer.inRound = bot.inRound;
    },
  });
}

export function removePlayer(table: Table, player: Player): void {
  if (!isHandRunning(table) || player.status === 'idle') {
    table.players = table.players.filter((other) => other !== player);
    return;
  }
  player.left = true;
  if (table.phase === 'betting' && player.status === 'active') {
    player.status = 'folded';
    recordMove(table, player, 'leave');
    continueBetting(table);
  }
}

function clearHand(table: Table): void {
  table.phase = 'lobby';
  table.street = 'preflop';
  table.players = table.players.filter((player) => !player.left);
  table.board = [];
  table.deck = [];
  table.winners = [];
  table.showdown = false;
  table.turnId = null;
  table.currentBet = 0;
  table.championId = null;
  table.lastEvent = null;
  for (const player of table.players) {
    player.status = 'idle';
    player.cards = [];
    player.bet = 0;
    player.committed = 0;
    player.actedAt = null;
    player.lastMove = null;
    player.wentAllIn = false;
  }
}

export function startNextHand(table: Table, deck: Card[]): boolean {
  if (isHandRunning(table)) return false;
  clearHand(table);
  seatWaitingPlayers(table);
  if (!table.roundRunning && !startRound(table)) return false;
  if (!table.players.some((player) => isAlive(player) && isReady(player))) return false;

  chargeAbsentPlayers(table);
  const survivors = table.players
    .filter(isAlive)
    .toSorted((a, b) => b.chips - a.chips);
  if (survivors.length < MIN_PLAYERS || survivors.every(({ bot }) => bot)) {
    finishRound(table, survivors[0]);
    return false;
  }
  const present = survivors.filter(isReady);
  if (present.length < MIN_PLAYERS) {
    table.phase = 'waiting';
    return false;
  }
  dealHand(table, present, deck);
  return true;
}

export function resumeRound(table: Table, returning: Player, deck: Card[]): void {
  const isPaused = table.phase === 'lobby' || table.phase === 'waiting';
  if (table.roundRunning && isPaused && isAlive(returning)) startNextHand(table, deck);
}

function startRound(table: Table): boolean {
  const entrants = new Set(table.players.filter(isReady));
  const canStart = entrants.size >= MIN_PLAYERS;
  for (const player of table.players) {
    player.inRound = canStart && entrants.has(player);
    player.chips = player.inRound || !canStart ? table.settings.startingChips : 0;
  }
  if (!canStart) return false;
  table.roundRunning = true;
  table.roundNumber += 1;
  table.handsInRound = 0;
  return true;
}

function chargeAbsentPlayers(table: Table): void {
  for (const player of table.players) {
    if (isAlive(player) && !isReady(player)) {
      player.chips = Math.max(0, player.chips - ABSENCE_PENALTY);
    }
  }
}

function finishRound(table: Table, champion: Player | undefined): void {
  table.roundRunning = false;
  if (!champion) return;
  champion.points += 1;
  table.championId = champion.id;
  table.phase = 'champion';
}

function dealHand(table: Table, dealt: Player[], deck: Card[]): void {
  const button = clockwise(dealt, table.buttonSeat)[0] as Player;
  const blindLevel = Math.floor(table.handsInRound / HANDS_PER_BLIND_LEVEL);

  table.phase = 'betting';
  table.handNumber += 1;
  table.handsInRound += 1;
  table.bigBlind = BIG_BLINDS[Math.min(blindLevel, BIG_BLINDS.length - 1)] as number;
  table.buttonSeat = button.seat;
  table.deck = deck;
  table.currentBet = table.bigBlind;
  table.minRaise = table.bigBlind;

  const order = clockwise(dealt, button.seat);
  for (const player of order) {
    player.status = 'active';
    player.cards = drawCards(table, 2);
  }

  const blinds = dealt.length === 2 ? [button, order[0]] : [order[0], order[1]];
  const [smallBlind, bigBlind] = blinds as [Player, Player];
  pay(smallBlind, table.bigBlind / 2);
  smallBlind.lastMove = 'blind';
  pay(bigBlind, table.bigBlind);
  bigBlind.lastMove = 'blind';

  passTurn(table, bigBlind.seat);
}

export function optionsFor(table: Table, player: Player): Options | null {
  if (table.phase !== 'betting' || table.turnId !== player.id) return null;

  const owed = table.currentBet - player.bet;
  const opponentCanRespond = table.players.some(
    (other) => other !== player && other.status === 'active',
  );
  const bettingReopened =
    player.actedAt === null || table.currentBet - player.actedAt >= table.minRaise;
  const allIn = player.bet + player.chips;

  return {
    toCall: Math.min(owed, player.chips),
    raise:
      player.chips > owed && opponentCanRespond && bettingReopened
        ? { min: Math.min(table.currentBet + table.minRaise, allIn), max: allIn }
        : null,
  };
}

export function act(table: Table, player: Player, action: Action): boolean {
  const options = optionsFor(table, player);
  if (!options) return false;

  switch (action.kind) {
    case 'fold':
      player.status = 'folded';
      recordMove(table, player, 'fold');
      break;
    case 'check':
      if (options.toCall > 0) return false;
      recordMove(table, player, 'check');
      break;
    case 'call':
      if (options.toCall === 0) return false;
      pay(player, options.toCall);
      recordMove(table, player, player.chips === 0 ? 'allin' : 'call');
      break;
    case 'raise': {
      const { raise } = options;
      if (!raise || !Number.isInteger(action.to)) return false;
      if (action.to < raise.min || action.to > raise.max) return false;
      const isOpeningBet = table.currentBet === 0;
      pay(player, action.to - player.bet);
      table.minRaise = Math.max(table.minRaise, action.to - table.currentBet);
      table.currentBet = action.to;
      if (player.chips === 0) recordMove(table, player, 'allin');
      else recordMove(table, player, isOpeningBet ? 'bet' : 'raise');
      break;
    }
  }

  player.actedAt = table.currentBet;
  continueBetting(table);
  return true;
}

export function actOnTimeout(table: Table): void {
  const player = table.players.find((other) => other.id === table.turnId);
  if (!player) return;
  player.timeouts += 1;
  if (player.timeouts >= MAX_TIMEOUTS) player.away = true;
  if (!act(table, player, { kind: 'check' })) act(table, player, { kind: 'fold' });
}

export function dealRunout(table: Table): void {
  if (table.phase !== 'runout') return;
  if (!dealNextStreet(table)) settle(table, true);
}

function recordMove(table: Table, player: Player, move: Move): void {
  player.lastMove = move;
  if (move === 'allin') player.wentAllIn = true;
  table.eventCount += 1;
  table.lastEvent = {
    sequence: table.eventCount,
    playerId: player.id,
    move,
    amount: player.bet,
  };
}

function drawCards(table: Table, amount: number): Card[] {
  return table.deck.splice(-amount);
}

function pay(player: Player, amount: number): void {
  const paid = Math.min(amount, player.chips);
  player.chips -= paid;
  player.bet += paid;
  player.committed += paid;
  if (player.chips === 0) player.status = 'allin';
}

function nextToAct(table: Table, fromSeat: number): Player | undefined {
  const active = table.players.filter((player) => player.status === 'active');
  const [only] = active;
  if (only && active.length === 1) {
    const rivals = table.players.filter((player) => player !== only && isContender(player));
    if (rivals.every((rival) => rival.bet <= only.bet)) return undefined;
  }
  return clockwise(active, fromSeat).find(
    (player) => player.actedAt === null || player.bet < table.currentBet,
  );
}

function continueBetting(table: Table): void {
  const current = table.players.find((player) => player.id === table.turnId);
  if (current) passTurn(table, current.seat - 1);
}

function passTurn(table: Table, fromSeat: number): void {
  if (table.players.filter(isContender).length === 1) {
    returnUncalledBet(table);
    settle(table, false);
    return;
  }
  const next = nextToAct(table, fromSeat);
  if (next) {
    table.turnId = next.id;
    return;
  }
  closeStreet(table);
}

function closeStreet(table: Table): void {
  returnUncalledBet(table);
  table.turnId = null;
  if (table.players.filter((player) => player.status === 'active').length < 2) {
    if (table.street === 'river') settle(table, true);
    else table.phase = 'runout';
    return;
  }
  if (dealNextStreet(table)) passTurn(table, table.buttonSeat);
  else settle(table, true);
}

function dealNextStreet(table: Table): boolean {
  const next = NEXT_STREET[table.street];
  if (!next) return false;
  table.street = next.street;
  table.board.push(...drawCards(table, next.cards));
  table.currentBet = 0;
  table.minRaise = table.bigBlind;
  for (const player of table.players) {
    player.bet = 0;
    player.actedAt = null;
    if (player.status === 'active') player.lastMove = null;
  }
  return true;
}

function returnUncalledBet(table: Table): void {
  const [top, second] = table.players.toSorted((a, b) => b.bet - a.bet);
  if (!top || !second || !isContender(top)) return;
  const excess = top.bet - second.bet;
  if (excess === 0) return;
  top.bet -= excess;
  top.committed -= excess;
  top.chips += excess;
  top.status = 'active';
}

function buildPots(table: Table): { amount: number; eligible: Player[] }[] {
  const contenders = table.players.filter(isContender);
  const levels = [...new Set(contenders.map((player) => player.committed))].sort((a, b) => a - b);
  return levels.map((level, index) => {
    const floor = levels[index - 1] ?? 0;
    const ceiling = index === levels.length - 1 ? Infinity : level;
    return {
      amount: table.players.reduce(
        (total, player) =>
          total + Math.max(0, Math.min(player.committed, ceiling) - floor),
        0,
      ),
      eligible: contenders.filter((player) => player.committed >= level),
    };
  });
}

function settle(table: Table, showdown: boolean): void {
  const winnings = new Map<Player, number>();
  const hands = new Map<Player, HandRank>(
    showdown
      ? table.players
          .filter(isContender)
          .map((player) => [player, evaluateHand([...player.cards, ...table.board])])
      : [],
  );

  for (const pot of buildPots(table)) {
    const scoreOf = (player: Player) => hands.get(player)?.score ?? 0;
    const best = Math.max(...pot.eligible.map(scoreOf));
    const winners = clockwise(
      pot.eligible.filter((player) => scoreOf(player) === best),
      table.buttonSeat,
    );
    const share = Math.floor(pot.amount / winners.length);
    const oddChips = pot.amount % winners.length;
    winners.forEach((player, index) => {
      const won = share + (index < oddChips ? 1 : 0);
      winnings.set(player, (winnings.get(player) ?? 0) + won);
    });
  }

  for (const [player, amount] of winnings) player.chips += amount;
  table.winners = [...winnings].map(([player, amount]) => ({
    playerId: player.id,
    amount,
    hand: showdown ? winningHand(player.cards, table.board, [...hands.values()]) : null,
  }));
  table.phase = 'result';
  table.turnId = null;
  table.showdown = showdown;
}
