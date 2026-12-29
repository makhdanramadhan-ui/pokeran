import type { Difficulty } from '../shared/difficulty.ts';
import type { GameId } from '../shared/games.ts';
import { navigate } from './navigation.ts';

interface NewRoom {
  game: GameId;
  passkey: string | null;
  bots: { difficulty: Difficulty; count: number } | null;
}

export async function createRoom(room: NewRoom): Promise<void> {
  const response = await fetch('/api/rooms', { method: 'POST', body: JSON.stringify(room) });
  if (!response.ok) throw new Error(`Room creation failed with ${response.status}`);
  const { code } = (await response.json()) as { code: string };
  navigate(`/meja/${code}`, { autoJoin: true, passkey: room.passkey });
}
