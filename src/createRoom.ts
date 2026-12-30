import type { Difficulty } from '../shared/difficulty.ts';
import type { GameSetup } from '../shared/settings.ts';
import { navigate } from './navigation.ts';

interface NewRoom {
  setup: GameSetup;
  passkey: string | null;
  bots: { difficulty: Difficulty; count: number } | null;
}

export async function createRoom({ setup, passkey, bots }: NewRoom): Promise<void> {
  const body = JSON.stringify({ ...setup, passkey, bots });
  const response = await fetch('/api/rooms', { method: 'POST', body });
  if (!response.ok) throw new Error(`Room creation failed with ${response.status}`);
  const { code } = (await response.json()) as { code: string };
  navigate(`/meja/${code}`, { autoJoin: true, passkey });
}
