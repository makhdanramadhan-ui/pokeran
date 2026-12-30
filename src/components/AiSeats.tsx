import { useState } from 'react';
import { DIFFICULTIES, type Difficulty } from '../../shared/difficulty.ts';
import type { RoomView, SeatView } from '../../shared/protocol.ts';
import { seatsTaken } from '../../shared/seating.ts';
import { seatLimit } from '../../shared/settings.ts';
import { messages } from '../i18n/language.ts';
import type { RoomConnection } from '../roomConnection.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { DialogButton } from './DialogButton.tsx';
import { Icon } from './Icon.tsx';

interface AiSeatsProps {
  view: RoomView;
  connection: RoomConnection;
}

export function AiSeats({ view, connection }: AiSeatsProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const { aiSeats: t, difficulties, setup } = messages();
  const players: SeatView[] = view.players;
  const taken = seatsTaken(players);
  const limit = seatLimit(view);
  const isFull = taken >= limit;

  return (
    <DialogButton
      className="button button-small ai-button"
      label={t.button}
      title={t.title}
      trigger={<><Icon name="robot" /> {t.button}</>}
    >
      <div className="ai-seats">
        <p>{t.explanation}</p>
        <ChoiceGroup
          legend={setup.difficulty}
          name="ai-difficulty"
          value={difficulty}
          onChange={setDifficulty}
          choices={(Object.keys(DIFFICULTIES) as Difficulty[]).map((level) => ({
            value: level,
            label: DIFFICULTIES[level],
            detail: difficulties[level],
          }))}
        />
        <button
          type="button"
          className="button button-primary"
          disabled={isFull}
          onClick={() => connection.send({ type: 'addBot', difficulty })}
        >
          {isFull ? t.full : t.add(taken, limit)}
        </button>
        <ul>
          {players.map(
            ({ id, name, bot }) =>
              bot && (
                <li key={id}>
                  <span>
                    <strong>{name}</strong> {DIFFICULTIES[bot]}
                  </span>
                  <button
                    type="button"
                    className="button button-small"
                    data-sound="back"
                    aria-label={t.removeLabel(name)}
                    onClick={() => connection.send({ type: 'removeBot', playerId: id })}
                  >
                    {t.remove}
                  </button>
                </li>
              ),
          )}
        </ul>
      </div>
    </DialogButton>
  );
}
