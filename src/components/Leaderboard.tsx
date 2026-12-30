import type { SeatView } from '../../shared/protocol.ts';
import { messages } from '../i18n/language.ts';
import { Icon } from './Icon.tsx';

export function Leaderboard({ players, youId }: { players: SeatView[]; youId: string }) {
  const ranked = players.toSorted((a, b) => b.points - a.points);
  return (
    <ol className="leaderboard">
      {ranked.map((player) => (
        <li key={player.id} className={player.id === youId ? 'leaderboard-you' : undefined}>
          <span className="leaderboard-rank">
            {ranked.filter((other) => other.points > player.points).length + 1}
          </span>
          <span className="leaderboard-name">{player.name}</span>
          {player.bot && <Icon name="robot" label="AI" />}
          <strong>{messages().points(player.points)}</strong>
        </li>
      ))}
    </ol>
  );
}
