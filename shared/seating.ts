import type { Difficulty } from './difficulty.ts';

export const MAX_SEATS = 10;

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
}

export type Identity = Pick<SeatedPlayer, 'id' | 'token' | 'name'> & { bot?: Difficulty };

export const isConnected = (player: SeatedPlayer) => !player.bot && player.disconnectedAt === null;

export const isPresent = (player: SeatedPlayer) => player.disconnectedAt === null && !player.away;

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
  } satisfies Partial<SeatedPlayer>);
}

export function takeSeat(
  players: SeatedPlayer[],
  capacity: number,
  identity: Identity,
): SeatedPlayer | null {
  const taken = new Set(players.map((player) => player.seat));
  const seat = Array.from({ length: capacity }, (_, index) => index).find(
    (index) => !taken.has(index),
  );
  if (seat === undefined) return null;
  return {
    bot: null,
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
