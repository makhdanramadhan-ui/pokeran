import type { PlayerView } from '../../shared/protocol.ts';

export function Leaderboard({ players, youId }: { players: PlayerView[]; youId: string }) {
  const ranked = players.toSorted((a, b) => b.points - a.points);
  return (
    <ol className="leaderboard">
      {ranked.map((player) => (
        <li key={player.id} className={player.id === youId ? 'leaderboard-you' : undefined}>
          <span className="leaderboard-rank">
            {ranked.filter((other) => other.points > player.points).length + 1}
          </span>
          <span className="leaderboard-name">{player.name}</span>
          <strong>{player.points} poin</strong>
        </li>
      ))}
    </ol>
  );
}
