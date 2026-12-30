import { useEffect, useState } from 'react';
import type { RoomSummary } from '../../shared/protocol.ts';
import { GAMES, type GameId } from '../../shared/games.ts';
import { messages } from '../i18n/language.ts';
import { Icon } from './Icon.tsx';

const REFRESH_MS = 5_000;

function useRooms(): { rooms: RoomSummary[] | null; failed: boolean } {
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function refresh() {
      if (document.visibilityState !== 'visible') return;
      try {
        const response = await fetch('/api/rooms', { signal: controller.signal });
        if (!response.ok) throw new Error(`Room list failed with ${response.status}`);
        setRooms((await response.json()) as RoomSummary[]);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return { rooms, failed };
}

function matches(room: RoomSummary, query: string): boolean {
  return [room.code, ...room.players].some((text) => text.toLowerCase().includes(query));
}

interface RoomListProps {
  game: GameId;
  onJoin: (code: string) => void;
}

export function RoomList({ game, onJoin }: RoomListProps) {
  const { games, rooms: t } = messages();
  const { rooms: allRooms, failed } = useRooms();
  const rooms = allRooms?.filter((room) => room.game === game);
  const [search, setSearch] = useState('');
  const visible = rooms?.filter((room) => matches(room, search.trim().toLowerCase())) ?? [];

  return (
    <section className="rooms" aria-labelledby="rooms-title">
      <h2 id="rooms-title">{t.title(games[game].name)}{rooms && ` (${rooms.length})`}</h2>
      <input
        type="search"
        aria-label={t.search}
        placeholder={t.searchHint}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {failed && <p role="alert">{t.failed}</p>}
      {!rooms && !failed && <p>{t.loading}</p>}
      {rooms && visible.length === 0 && (
        <p>{rooms.length === 0 ? t.empty : t.noMatch}</p>
      )}
      <ul>
        {visible.map((room) => (
          <RoomRow key={room.code} room={room} onJoin={onJoin} />
        ))}
      </ul>
    </section>
  );
}

function RoomRow({ room, onJoin }: { room: RoomSummary; onJoin: (code: string) => void }) {
  const { people, rooms: t } = messages();
  const { capacity } = GAMES[room.game];
  const isFull = room.players.length >= capacity;
  return (
    <li className="room-row">
      <div className="room-row-info">
        <p className="room-row-title">
          <strong>
            {room.code}
            {room.isPrivate && <Icon name="lock" label={t.privateLabel} />}
          </strong>
          <span>{people(`${room.players.length}/${capacity}`)}
            {room.botCount > 0 && ` + ${room.botCount} AI`}</span>
        </p>
        <p className="room-row-players">{room.players.join(', ')}</p>
        <p className="room-row-status">
          {room.playing ? t.playing(room.roundNumber) : t.waiting}
        </p>
      </div>
      <button
        type="button"
        className="button button-small"
        aria-label={isFull ? t.fullLabel(room.code) : t.joinLabel(room.code)}
        disabled={isFull}
        onClick={() => onJoin(room.code)}
      >
        {isFull ? t.full : messages().setup.join}
      </button>
    </li>
  );
}
