import { GAMES } from '../../shared/games.ts';
import type { ClientMessage, RoomAccess, RoomView, SeatView } from '../../shared/protocol.ts';
import { messages } from '../i18n/language.ts';
import { isPausedWithout, playerName } from '../players.ts';

interface IdleControlsProps {
  you: SeatView;
  view: RoomView;
  access: RoomAccess;
  awayText: string;
  waitingText: string;
  send: (message: ClientMessage) => void;
}

export function IdleControls({
  you,
  view,
  access,
  awayText,
  waitingText,
  send,
}: IdleControlsProps) {
  const { holdem, room: t } = messages();
  if (you.away) {
    return (
      <div className="controls">
        <p>{isPausedWithout(view) ? t.pausedForYou : awayText}</p>
        <button type="button" className="button button-primary" onClick={() => send({ type: 'back' })}>
          {t.playAgain}
        </button>
      </div>
    );
  }
  if (view.phase !== 'lobby') return <div className="controls"><p>{you.takesBotSeat ? t.replacesBotSoon : waitingText}</p></div>;

  const seated: SeatView[] = view.players;
  const ready = seated.filter(({ connected, away }) => connected && !away).length;
  if (access.hostId !== you.id) {
    return (
      <div className="controls">
        <p>{t.waitingForHost(playerName(view, access.hostId))}</p>
      </div>
    );
  }
  const { minPlayers, minPresent } = GAMES[view.game];
  const isPaused = view.game === 'holdem' && view.roundRunning;
  return (
    <div className="controls">
      <p>{t.readyPlayers(ready)}</p>
      <button
        type="button"
        className="button button-primary"
        disabled={!isPaused && (seated.length < minPlayers || ready < minPresent)}
        onClick={() => send({ type: 'start' })}
      >
        {isPaused ? holdem.resume : t.start}
      </button>
    </div>
  );
}
