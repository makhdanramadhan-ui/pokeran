import type { Difficulty } from './difficulty.ts';

export const MAX_SEATS = 20;

export const VOICE_STATES = ['off', 'muted', 'deafened', 'live'] as const;
export type VoiceState = (typeof VOICE_STATES)[number];

export interface SeatedPlayer {
  id: string;
  token: string;
  name: string;
  seat: number;
  points: number;
  timeouts: number;
  voice: VoiceState;
  disconnectedAt: number | null;
  away: boolean;
  bot: Difficulty | null;
  takesBotSeat: boolean;
}

export type Identity = Pick<SeatedPlayer, 'id' | 'token' | 'name'> &
  Partial<Pick<SeatedPlayer, 'bot' | 'takesBotSeat'>>;

export const isConnected = (player: SeatedPlayer) => !player.bot && player.disconnectedAt === null;

export const isPresent = (player: SeatedPlayer) => player.disconnectedAt === null && !player.away;

export const seatsTaken = (players: Pick<SeatedPlayer, 'takesBotSeat'>[]) =>
  players.filter(({ takesBotSeat }) => !takesBotSeat).length;

export function spareBot(players: SeatedPlayer[]): SeatedPlayer | undefined {
  const bots = players.filter(({ bot }) => bot);
  return bots.length > players.length - seatsTaken(players) ? bots[0] : undefined;
}

interface Handover<T> {
  canReplace: (bot: T, newcomer: T) => boolean;
  inherit: (newcomer: T, bot: T) => void;
}

export function seatNewcomers<T extends SeatedPlayer>(
  table: { players: T[]; turnId: string | null },
  { canReplace, inherit }: Handover<T>,
): void {
  for (const newcomer of table.players.filter(({ takesBotSeat }) => takesBotSeat)) {
    const bots = table.players.filter(({ bot }) => bot);
    const replaced = bots.find((bot) => canReplace(bot, newcomer));
    if (bots.length === 0 || replaced) newcomer.takesBotSeat = false;
    if (!replaced) continue;
    newcomer.seat = replaced.seat;
    inherit(newcomer, replaced);
    if (table.turnId === replaced.id) table.turnId = newcomer.id;
    table.players = table.players.filter((player) => player !== replaced);
  }
  table.players.sort((a, b) => a.seat - b.seat);
}

export function takeOver(
  player: SeatedPlayer,
  { token, name, bot }: Pick<SeatedPlayer, 'token' | 'name' | 'bot'>,
): void {
  Object.assign(player, {
    token,
    name,
    bot,
    points: 0,
    timeouts: 0,
    voice: 'off',
    disconnectedAt: null,
    away: false,
    takesBotSeat: false,
  } satisfies Partial<SeatedPlayer>);
}

export function takeSeat(players: SeatedPlayer[], identity: Identity): SeatedPlayer | null {
  const taken = new Set(players.map((player) => player.seat));
  const seat = Array.from({ length: MAX_SEATS }, (_, index) => index).find(
    (index) => !taken.has(index),
  );
  if (seat === undefined) return null;
  return {
    bot: null,
    takesBotSeat: false,
    ...identity,
    seat,
    points: 0,
    timeouts: 0,
    voice: 'off',
    disconnectedAt: null,
    away: false,
  };
}

export function clockwise<T extends { seat: number }>(players: T[], fromSeat: number): T[] {
  const distance = (player: T) => (player.seat - fromSeat - 1 + MAX_SEATS) % MAX_SEATS;
  return players.toSorted((a, b) => distance(a) - distance(b));
}
