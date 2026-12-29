import type { TableView } from '../../shared/protocol.ts';

export function TurnTimer({ timer }: { timer: NonNullable<TableView['timer']> }) {
  return (
    <span
      className="turn-timer"
      style={{
        animationDuration: `${timer.total}ms`,
        animationDelay: `${timer.remaining - timer.total}ms`,
      }}
    />
  );
}
