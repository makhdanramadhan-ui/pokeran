import type { Card, HandName } from '../../shared/cards.ts';
import { HANDS_PER_BLIND_LEVEL, STARTING_CHIPS } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { DialogButton } from './DialogButton.tsx';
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
  return (
    <DialogButton
      className="icon-button"
      label="Cara main"
      title="Cara main"
      trigger={<Icon name="help" />}
    >
      <p>
        Kamu pegang 2 kartu rahasia. Bandar membuka 5 kartu bersama di tengah: tiga, lalu satu, lalu
        satu lagi. Susunan 5 kartu terbaik dari ketujuhnya yang menang.
      </p>
      <p>
        Tiap ronde semua mulai dari {formatChips(STARTING_CHIPS)} chip gratis. Chip habis berarti
        gugur. Orang terakhir yang bertahan dapat 1 poin, lalu ronde baru mulai lagi.
      </p>
      <p>
        Taruhan wajib (blind) digilir ke dua pemain dan naik tiap {HANDS_PER_BLIND_LEVEL} kali bagi
        kartu.
      </p>
      <dl className="rules-actions">
        <div><dt>Check</dt><dd>lewat tanpa nambah chip</dd></div>
        <div><dt>Call</dt><dd>samain taruhan</dd></div>
        <div><dt>Raise</dt><dd>naikin taruhan</dd></div>
        <div><dt>Fold</dt><dd>buang kartu, nyerah untuk kartu ini</dd></div>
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
    </DialogButton>
  );
}
