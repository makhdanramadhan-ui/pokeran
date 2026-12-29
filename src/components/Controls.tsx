import { useState } from 'react';
import type { ClientMessage, PlayerView, TableView } from '../../shared/protocol.ts';
import { BIG_BLIND, SMALL_BLIND, STARTING_CHIPS, type Action, type Options } from '../../shared/table.ts';
import { formatChips } from '../format.ts';

interface ControlsProps {
  view: TableView;
  you: PlayerView;
  send: (message: ClientMessage) => void;
}

export function Controls({ view, you, send }: ControlsProps) {
  if (view.options) {
    return (
      <BettingControls
        key={`${view.handNumber}:${view.street}:${view.currentBet}`}
        options={view.options}
        view={view}
        act={(action) => send({ type: 'act', action })}
      />
    );
  }

  const handRunning = view.phase === 'betting' || view.phase === 'runout';
  const stillPlaying = handRunning && (you.status === 'active' || you.status === 'allin');

  if (you.chips === 0 && !stillPlaying) {
    return (
      <div className="controls">
        <p>Chip kamu habis.</p>
        <button className="button button-primary" onClick={() => send({ type: 'refill' })}>
          Ambil {formatChips(STARTING_CHIPS)} chip lagi
        </button>
      </div>
    );
  }
  if (you.away) {
    return (
      <div className="controls">
        <p>Kamu lagi istirahat karena waktunya habis.</p>
        <button className="button button-primary" onClick={() => send({ type: 'back' })}>
          Main lagi
        </button>
      </div>
    );
  }
  if (view.phase === 'lobby') {
    const ready = view.players.filter(
      (player) => player.connected && !player.away && player.chips > 0,
    ).length;
    return (
      <div className="controls">
        <p>{ready} pemain siap</p>
        <button
          className="button button-primary"
          disabled={ready < 2}
          onClick={() => send({ type: 'start' })}
        >
          Mulai main
        </button>
      </div>
    );
  }
  return <div className="controls"><p>{waitingText(view, you)}</p></div>;
}

function waitingText(view: TableView, you: PlayerView): string {
  if (view.phase === 'result') return 'Ronde berikutnya sebentar lagi';
  if (you.status === 'idle') return 'Kamu ikut di ronde berikutnya';
  if (you.status === 'folded') return 'Kamu fold. Tunggu ronde ini selesai';
  if (you.status === 'allin') return 'Kamu all-in';
  return 'Tunggu giliran kamu';
}

interface BettingControlsProps {
  options: Options;
  view: TableView;
  act: (action: Action) => void;
}

function BettingControls({ options, view, act }: BettingControlsProps) {
  const { toCall, raise } = options;
  const [amount, setAmount] = useState(raise?.min ?? 0);
  const potAfterCall = view.pot + toCall;
  const callIsAllIn = view.players.find(({ id }) => id === view.youId)?.chips === toCall;

  const clamp = (value: number) =>
    raise ? Math.min(raise.max, Math.max(raise.min, Math.round(value))) : 0;
  const presets = [
    { label: '½ pot', value: clamp(view.currentBet + potAfterCall / 2) },
    { label: 'Pot', value: clamp(view.currentBet + potAfterCall) },
    { label: 'All-in', value: clamp(Infinity) },
  ];

  return (
    <div className="controls betting">
      {raise && (
        <div className="raise">
          <div className="raise-amount">
            <button
              className="button button-small"
              aria-label="Kurangi taruhan"
              onClick={() => setAmount(clamp(amount - BIG_BLIND))}
            >
              −
            </button>
            <input
              type="range"
              aria-label="Jumlah taruhan"
              min={raise.min}
              max={raise.max}
              step={raise.max - raise.min > BIG_BLIND ? SMALL_BLIND : 1}
              value={amount}
              onChange={(event) => setAmount(event.target.valueAsNumber)}
            />
            <button
              className="button button-small"
              aria-label="Tambah taruhan"
              onClick={() => setAmount(clamp(amount + BIG_BLIND))}
            >
              +
            </button>
          </div>
          <div className="presets">
            {presets.map(({ label, value }) => (
              <button key={label} className="button button-small" onClick={() => setAmount(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="actions">
        <button className="button button-fold" onClick={() => act({ kind: 'fold' })}>Fold</button>
        <button className="button" onClick={() => act({ kind: toCall === 0 ? 'check' : 'call' })}>
          {toCall === 0 ? 'Check' : `${callIsAllIn ? 'All-in' : 'Call'} ${formatChips(toCall)}`}
        </button>
        {raise && (
          <button
            className="button button-primary"
            onClick={() => act({ kind: 'raise', to: amount })}
          >
            {amount === raise.max ? 'All-in' : view.currentBet === 0 ? 'Bet' : 'Raise'}{' '}
            {formatChips(amount)}
          </button>
        )}
      </div>
    </div>
  );
}
