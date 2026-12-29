import { rankOf, suitOf, type Card, type Suit } from '../../shared/cards.ts';

const SUIT_PATHS: Record<Suit, string> = {
  s: 'M12 2c2.500 4 8 6.500 8 11a4 4 0 0 1-6.700 3c.2 2.200 1 4 2.200 5.500h-7c1.200-1.500 2-3.300 2.200-5.500A4 4 0 0 1 4 13c0-4.500 5.500-7 8-11z',
  h: 'M12 21C7 16.500 3 13 3 8.500A4.700 4.700 0 0 1 12 6a4.700 4.700 0 0 1 9 2.500C21 13 17 16.500 12 21z',
  d: 'M12 2l7.500 10L12 22 4.500 12z',
  c: 'M12 2.500a4.300 4.300 0 0 1 3.900 6.200 4.300 4.300 0 1 1-2.600 7.700c.2 2 .9 3.600 2.200 5.100h-7c1.300-1.500 2-3.100 2.200-5.100a4.300 4.300 0 1 1-2.600-7.700A4.300 4.300 0 0 1 12 2.500z',
};

const SUIT_NAMES: Record<Suit, string> = { s: 'sekop', h: 'hati', d: 'wajik', c: 'keriting' };

export function PlayingCard({ card }: { card: Card | null }) {
  if (!card) return <span className="card card-back" role="img" aria-label="Kartu tertutup" />;
  const suit = suitOf(card);
  const rank = rankOf(card) === 'T' ? '10' : rankOf(card);
  return (
    <span
      className={`card ${suit === 'h' || suit === 'd' ? 'card-red' : ''}`}
      role="img"
      aria-label={`${rank} ${SUIT_NAMES[suit]}`}
    >
      <span className="card-rank">{rank}</span>
      <svg className="card-suit" viewBox="0 0 24 24" aria-hidden="true">
        <path d={SUIT_PATHS[suit]} />
      </svg>
    </span>
  );
}
