import { useState } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../shared/difficulty.ts';
import { GAMES, type GameId } from '../../shared/games.ts';
import { DEFAULT_SETUPS, type GameSetup } from '../../shared/settings.ts';
import { createRoom } from '../createRoom.ts';
import { messages } from '../i18n/language.ts';
import { GAME_PATHS } from '../navigation.ts';
import { loadName, saveName } from '../storage.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { Form } from './Form.tsx';
import { MenuFrame } from './MenuFrame.tsx';
import { NameField } from './NameField.tsx';
import { SettingsFields } from './SettingsFields.tsx';

const DEFAULT_OPPONENTS = 3;

export function AiSetup({ game }: { game: GameId }) {
  const { difficulties, games, setup: t } = messages();
  const [setup, setSetup] = useState<GameSetup>(DEFAULT_SETUPS[game]);
  const [name, setName] = useState(loadName);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState(DEFAULT_OPPONENTS);
  const [status, setStatus] = useState<'idle' | 'creating' | 'failed'>('idle');
  const minOpponents = GAMES[game].minPlayers - 1;
  const maxOpponents = GAMES[game].capacity - 1;

  async function start() {
    saveName(name);
    setStatus('creating');
    try {
      await createRoom({ setup, passkey: null, bots: { difficulty, count } });
    } catch {
      setStatus('failed');
    }
  }

  return (
    <MenuFrame title={t.aiTitle(games[game].name)} backTo={GAME_PATHS[game]} game={game}>
      <Form className="panel menu-column" onSubmit={start}>
        <ChoiceGroup
          legend={t.difficulty}
          name="difficulty"
          value={difficulty}
          onChange={setDifficulty}
          choices={(Object.keys(DIFFICULTIES) as Difficulty[]).map((level) => ({
            value: level,
            label: DIFFICULTIES[level],
            detail: difficulties[level],
          }))}
        />
        {maxOpponents > minOpponents && (
          <div className="stepper" role="group" aria-label={t.opponents}>
            <span>{t.opponents}</span>
            <button
              type="button"
              className="button button-small"
              aria-label={t.fewerOpponents}
              disabled={count === minOpponents}
              onClick={() => setCount(count - 1)}
            >
              −
            </button>
            <output>{count}</output>
            <button
              type="button"
              className="button button-small"
              aria-label={t.moreOpponents}
              disabled={count === maxOpponents}
              onClick={() => setCount(count + 1)}
            >
              +
            </button>
          </div>
        )}
        <SettingsFields setup={setup} playerCount={count + 1} onChange={setSetup} />
        <NameField value={name} onChange={setName} />
        <button className="button button-primary" disabled={status === 'creating'}>
          {status === 'creating' ? t.preparing : t.start}
        </button>
        {status === 'failed' && (
          <p role="alert">{t.failed}</p>
        )}
      </Form>
    </MenuFrame>
  );
}
