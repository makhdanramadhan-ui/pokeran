import type { TableSeats } from '../shared/protocol.ts';

const listFormat = new Intl.ListFormat('id-ID');

export const playerNames = (view: TableSeats, ids: string[]) =>
  listFormat.format(ids.map((id) => playerName(view, id)));

export function playerName(view: TableSeats, id: string | null): string {
  if (id === view.youId) return 'Kamu';
  return view.players.find((player) => player.id === id)?.name ?? 'Pemain yang keluar';
}
