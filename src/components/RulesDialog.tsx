import { useRef } from 'react';
import type { Card, HandName } from '../../shared/cards.ts';
import { BIG_BLIND, SMALL_BLIND, STARTING_CHIPS } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';

const EXAMPLES: [HandName, Card[]][] = [
  ['Royal Flush', ['As', 'Ks', 'Qs', 'Js', 'Ts']],
  ['Straight Flush', ['9h', '8h', '7h', '6h', '5h']],
  ['Four of a Kind', ['Qs', 'Qh', 'Qd', 'Qc', '4s']],
  ['Full House', ['Ks', 'Kh', 'Kd', '7c', '7h']],
  ['Flush', ['Ad', 'Jd', '8d', '6d', '2d']],
  ['Straight', ['Ts', '9d', '8c', '7h', '6s']],
  ['Three of a Kind', ['8s', '8h', '8d', 'Kc', '3h']],
  ['Two Pair', ['Js', 'Jd', '5c', '5h', 'As']],
  ['One Pair', ['Ah', 'Ac', '9s', '6d', '2c']],
  ['High Card', ['As', 'Jh', '8c', '5d', '3s']],
];

export function RulesDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Cara main"
        title="Cara main"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="help" />
      </button>
      <dialog ref={dialog} className="rules" aria-labelledby="rules-title">
        <div className="rules-header">
          <h2 id="rules-title">Cara main</h2>
          <form method="dialog">
            <button className="icon-button" aria-label="Tutup">
              <Icon name="close" />
            </button>
          </form>
        </div>
        <p>
          Kamu pegang 2 kartu rahasia. Bandar membuka 5 kartu bersama di tengah: tiga, lalu satu,
          lalu satu lagi. Susunan 5 kartu terbaik dari ketujuhnya yang menang.
        </p>
        <p>
          Semua mulai dari {formatChips(STARTING_CHIPS)} chip gratis. Taruhan wajibnya{' '}
          {SMALL_BLIND} dan {BIG_BLIND}, gantian tiap ronde. Kalau chip habis, bisa ambil lagi.
        </p>
        <dl className="rules-actions">
          <div><dt>Check</dt><dd>lewat tanpa nambah chip</dd></div>
          <div><dt>Call</dt><dd>samain taruhan</dd></div>
          <div><dt>Raise</dt><dd>naikin taruhan</dd></div>
          <div><dt>Fold</dt><dd>buang kartu, nyerah di ronde ini</dd></div>
        </dl>
        <h3>Urutan kartu, dari yang paling kuat</h3>
        <ol className="rules-hands">
          {EXAMPLES.map(([name, cards]) => (
            <li key={name}>
              <span>{name}</span>
              <span className="card-row">
                {cards.map((card) => <PlayingCard key={card} card={card} />)}
              </span>
            </li>
          ))}
        </ol>
      </dialog>
    </>
  );
}
