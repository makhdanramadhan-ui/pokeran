import { rankOf, rankText, suitOf, type Card } from '../../shared/cards.ts';
import { messages } from '../i18n/language.ts';
import { SUIT_PATHS } from '../suits.ts';

interface PlayingCardProps {
  card: Card;
  isHighlighted?: boolean;
}

export function PlayingCard({ card, isHighlighted = false }: PlayingCardProps) {
  const suit = suitOf(card);
  const rank = rankText(rankOf(card));
  const classes = [
    'card',
    (suit === 'h' || suit === 'd') && 'card-red',
    isHighlighted && 'card-highlighted',
  ];
  return (
    <span
      className={classes.filter(Boolean).join(' ')}
      role="img"
      aria-label={`${rank} ${messages().suits[suit]}`}
    >
      <span className="card-rank">{rank}</span>
      <svg className="card-suit" viewBox="0 0 24 24" aria-hidden="true">
        <path d={SUIT_PATHS[suit]} />
      </svg>
    </span>
  );
}
