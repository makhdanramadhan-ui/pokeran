import { useState } from 'react';
import type { ClientMessage, HoldemPlayerView, HoldemView } from '../../shared/protocol.ts';
import { ABSENCE_PENALTY, type Action, type Options } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { aiDifficulty } from '../players.ts';

interface ControlsProps {
  view: HoldemView;
  you: HoldemPlayerView;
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

  if (you.away) {
    return (
      <div className="controls">
        <p>
          {aiDifficulty(view)
            ? 'Meja dijeda sampai kamu balik.'
            : `Kamu lagi istirahat. Tiap putaran chip kamu berkurang ${ABSENCE_PENALTY}.`}
        </p>
        <button className="button button-primary" onClick={() => send({ type: 'back' })}>
          Main lagi
        </button>
      </div>
    );
  }
  if (view.phase === 'lobby') {
    const ready = view.players.filter((player) => player.connected && !player.away).length;
    return (
      <div className="controls">
        <p>{ready} pemain siap</p>
        <button
          className="button button-primary"
          disabled={!view.roundRunning && ready < 2}
          onClick={() => send({ type: 'start' })}
        >
          {view.roundRunning ? 'Lanjutkan ronde' : 'Mulai main'}
        </button>
      </div>
    );
  }
  return <div className="controls"><p>{waitingText(view, you)}</p></div>;
}

function waitingText(view: HoldemView, you: HoldemPlayerView): string {
  if (view.phase === 'champion') return 'Ronde berikutnya mulai sebentar lagi';
  if (!you.inRound) return 'Kamu ikut di ronde berikutnya. Nonton dulu ya';
  if (you.chips === 0 && you.status !== 'allin') {
    return 'Chip kamu habis. Tunggu sampai ronde ini ada juaranya';
  }
  if (view.phase === 'waiting') {
    return `Lawan lagi putus. Chipnya berkurang ${ABSENCE_PENALTY} tiap 10 detik sampai dia balik`;
  }
  if (view.phase === 'result') return 'Kartu berikutnya dibagi sebentar lagi';
  if (you.status === 'idle') return 'Kamu langsung ikut di pembagian kartu berikutnya';
  if (you.status === 'folded') return 'Kamu fold. Tunggu kartu berikutnya';
  if (you.status === 'allin') return 'Kamu all-in';
  return 'Tunggu giliran kamu';
}

interface BettingControlsProps {
  options: Options;
  view: HoldemView;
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
              onClick={() => setAmount(clamp(amount - view.bigBlind))}
            >
              −
            </button>
            <input
              type="range"
              aria-label="Jumlah taruhan"
              min={raise.min}
              max={raise.max}
              step={raise.max - raise.min > view.bigBlind ? view.bigBlind : 1}
              value={amount}
              onChange={(event) => setAmount(event.target.valueAsNumber)}
            />
            <button
              className="button button-small"
              aria-label="Tambah taruhan"
              onClick={() => setAmount(clamp(amount + view.bigBlind))}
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
        <button className="button button-call" onClick={() => act({ kind: toCall === 0 ? 'check' : 'call' })}>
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
