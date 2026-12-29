import { useState, type FormEvent } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../shared/difficulty.ts';
import { GAMES, type GameId } from '../../shared/games.ts';
import { createRoom } from '../createRoom.ts';
import { GAME_PATHS } from '../navigation.ts';
import { loadName, saveName } from '../storage.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { MenuFrame } from './MenuFrame.tsx';
import { NameField } from './NameField.tsx';

const DEFAULT_OPPONENTS = 3;

export function AiSetup({ game }: { game: GameId }) {
  const [name, setName] = useState(loadName);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState(DEFAULT_OPPONENTS);
  const [status, setStatus] = useState<'idle' | 'creating' | 'failed'>('idle');
  const minOpponents = GAMES[game].minPlayers - 1;
  const maxOpponents = GAMES[game].capacity - 1;

  async function start(event: FormEvent) {
    event.preventDefault();
    saveName(name);
    setStatus('creating');
    try {
      await createRoom({ game, passkey: null, bots: { difficulty, count } });
    } catch {
      setStatus('failed');
    }
  }

  return (
    <MenuFrame title={`${GAMES[game].name} lawan AI`} backTo={GAME_PATHS[game]} game={game}>
      <form className="panel menu-column" onSubmit={start}>
        <ChoiceGroup
          legend="Tingkat kesulitan"
          name="difficulty"
          value={difficulty}
          onChange={setDifficulty}
          choices={(Object.keys(DIFFICULTIES) as Difficulty[]).map((level) => ({
            value: level,
            label: DIFFICULTIES[level].name,
            detail: DIFFICULTIES[level].tagline,
          }))}
        />
        <div className="stepper" role="group" aria-label="Jumlah lawan">
          <span>Jumlah lawan</span>
          <button
            type="button"
            className="button button-small"
            aria-label="Kurangi lawan"
            disabled={count === minOpponents}
            onClick={() => setCount(count - 1)}
          >
            −
          </button>
          <output>{count}</output>
          <button
            type="button"
            className="button button-small"
            aria-label="Tambah lawan"
            disabled={count === maxOpponents}
            onClick={() => setCount(count + 1)}
          >
            +
          </button>
        </div>
        <NameField value={name} onChange={setName} />
        <button className="button button-primary" disabled={status === 'creating'}>
          {status === 'creating' ? 'Menyiapkan meja…' : 'Mulai main'}
        </button>
        {status === 'failed' && (
          <p role="alert">Meja gagal dibuat. Cek koneksi, lalu coba lagi.</p>
        )}
      </form>
    </MenuFrame>
  );
}
