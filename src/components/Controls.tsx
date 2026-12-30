import { useState } from 'react';
import type { ClientMessage, HoldemPlayerView, HoldemView, RoomAccess } from '../../shared/protocol.ts';
import { ABSENCE_PENALTY, type Action, type Options } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { IdleControls } from './IdleControls.tsx';

interface ControlsProps {
  view: HoldemView;
  you: HoldemPlayerView;
  access: RoomAccess;
  send: (message: ClientMessage) => void;
}

export function Controls({ view, you, access, send }: ControlsProps) {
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

  return (
    <IdleControls
      you={you}
      view={view}
      access={access}
      awayText={messages().holdem.restingPenalty(ABSENCE_PENALTY)}
      waitingText={waitingText(view, you)}
      send={send}
    />
  );
}

function waitingText(view: HoldemView, you: HoldemPlayerView): string {
  const { holdem: t, room } = messages();
  if (view.phase === 'champion') return room.nextRoundSoon;
  if (!you.inRound) return room.joinNextRound;
  if (you.chips === 0 && you.status !== 'allin') return t.outOfChips;
  if (view.phase === 'waiting') return t.opponentGone(ABSENCE_PENALTY);
  if (view.phase === 'result') return t.nextHandSoon;
  if (you.status === 'idle') return t.joinNextHand;
  if (you.status === 'folded') return t.folded;
  if (you.status === 'allin') return t.allIn;
  return t.wait;
}

interface BettingControlsProps {
  options: Options;
  view: HoldemView;
  act: (action: Action) => void;
}

function BettingControls({ options, view, act }: BettingControlsProps) {
  const { toCall, raise } = options;
  const t = messages().holdem;
  const [amount, setAmount] = useState(raise?.min ?? 0);
  const potAfterCall = view.pot + toCall;
  const step = raise && raise.max - raise.min > view.bigBlind ? view.bigBlind : 1;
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
              aria-label={t.lessBet}
              onClick={() => setAmount(clamp(amount - view.bigBlind))}
            >
              −
            </button>
            <input
              type="range"
              aria-label={t.amount}
              min={raise.min}
              max={raise.max}
              step={step}
              value={amount}
              onChange={({ target: { valueAsNumber } }) =>
                setAmount(valueAsNumber + step > raise.max ? raise.max : valueAsNumber)
              }
            />
            <button
              className="button button-small"
              aria-label={t.moreBet}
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
