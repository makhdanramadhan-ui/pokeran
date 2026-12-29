import { GAMES, type GameId } from '../../shared/games.ts';
import type { Card } from '../../shared/cards.ts';
import { PlayingCard } from './PlayingCard.tsx';

const SAMPLES: Record<GameId, Card[]> = {
  holdem: ['As', 'Ah'],
  banting: ['2s', '2h'],
};

interface GamePickerProps {
  selected: GameId | null;
  onSelect: (game: GameId) => void;
}

export function GamePicker({ selected, onSelect }: GamePickerProps) {
  return (
    <div className="game-picker" role="group" aria-label="Pilih mode">
      {(Object.keys(GAMES) as GameId[]).map((game) => (
        <button
          key={game}
          type="button"
          className="game-option"
          aria-pressed={selected === game}
          onClick={() => onSelect(game)}
        >
          <span className="game-option-cards" aria-hidden="true">
            {SAMPLES[game].map((card) => <PlayingCard key={card} card={card} />)}
          </span>
          <strong>{GAMES[game].name}</strong>
          <span className="game-option-detail">{GAMES[game].tagline}</span>
          <small>2 sampai {GAMES[game].capacity} orang</small>
        </button>
      ))}
    </div>
  );
}
