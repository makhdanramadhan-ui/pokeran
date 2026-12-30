import type { RoomView, TableSeats } from '../shared/protocol.ts';
import { messages } from './i18n/language.ts';

export const playerNames = (view: TableSeats, ids: string[]) =>
  new Intl.ListFormat(messages().locale).format(ids.map((id) => playerName(view, id)));

export const championIds = (view: RoomView): string[] => {
  if (view.game === 'honesty') return view.championIds;
  return view.championId ? [view.championId] : [];
};

export const isPausedWithout = (view: TableSeats) =>
  !view.players.some(
    ({ id, bot, connected, away }) => id !== view.youId && !bot && connected && !away,
  );

export function playerName(view: TableSeats, id: string | null): string {
  if (id === view.youId) return messages().you;
  return view.players.find((player) => player.id === id)?.name ?? messages().formerPlayer;
}

export const playerObject = (view: TableSeats, id: string) =>
  id === view.youId ? messages().youObject : playerName(view, id);

export const turnText = (view: TableSeats & { turnId: string | null }) => {
  const { yourTurn, turnOf } = messages().room;
  return view.turnId === view.youId ? yourTurn : turnOf(playerName(view, view.turnId));
};
