import type { TimerView } from '../../shared/protocol.ts';

export function TurnTimer({ timer }: { timer: TimerView }) {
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
