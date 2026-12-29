import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Card, HandName } from '../../shared/cards.ts';
import { HANDS_PER_BLIND_LEVEL, STARTING_CHIPS } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';

const HANDS: [HandName, Card[], string][] = [
  ['Royal Flush', ['As', 'Ks', 'Qs', 'Js', 'Ts'], '10 sampai A, lambang sama'],
  ['Straight Flush', ['9h', '8h', '7h', '6h', '5h'], 'berurutan, lambang sama'],
  ['Four of a Kind', ['Qs', 'Qh', 'Qd', 'Qc'], 'empat angka sama'],
  ['Full House', ['Ks', 'Kh', 'Kd', '7c', '7h'], 'tiga sama + sepasang'],
  ['Flush', ['Ad', 'Jd', '8d', '6d', '2d'], 'lima lambang sama'],
  ['Straight', ['Ts', '9d', '8c', '7h', '6s'], 'lima angka berurutan'],
  ['Three of a Kind', ['8s', '8h', '8d'], 'tiga angka sama'],
  ['Two Pair', ['Js', 'Jd', '5c', '5h'], 'dua pasang'],
  ['One Pair', ['Ah', 'Ac'], 'sepasang'],
  ['High Card', ['Ks'], 'tidak ada pasangan, kartu terbesar'],
];

function CardRow({ cards, highlighted = [] }: { cards: Card[]; highlighted?: Card[] }) {
  return (
    <span className="card-row">
      {cards.map((card) => (
        <PlayingCard key={card} card={card} isHighlighted={highlighted.includes(card)} />
      ))}
    </span>
  );
}

const STEPS: { title: string; content: ReactNode }[] = [
  {
    title: 'Tujuannya gampang',
    content: (
      <>
        <CardRow cards={['As', 'Ah', 'Kd']} />
        <p>
          Habisin chip semua lawan. Tiap ronde semua orang mulai dari{' '}
          <strong>{formatChips(STARTING_CHIPS)} chip gratis</strong>. Orang terakhir yang masih
          punya chip dapat <strong>1 poin</strong> di leaderboard, lalu ronde baru mulai lagi.
        </p>
        <p>Chipnya cuma mainan, bukan uang asli.</p>
      </>
    ),
  },
  {
    title: 'Kartu kamu dan kartu meja',
    content: (
      <>
        <div className="tutorial-example">
          <span>Kartu kamu (rahasia)</span>
          <CardRow cards={['Kh', '7s']} highlighted={['Kh']} />
          <span>Kartu meja (punya bersama)</span>
          <CardRow cards={['Kc', '4d', '9s', '2h', 'Jc']} highlighted={['Kc']} />
        </div>
        <p>
          Kamu dapat 2 kartu rahasia. Bandar membuka 5 kartu di meja. Susunan 5 kartu terbaik dari
          ketujuhnya yang diadu. Di contoh ini kamu punya <strong>One Pair K</strong>.
        </p>
      </>
    ),
  },
  {
    title: 'Jalannya permainan',
    content: (
      <>
        <ol className="tutorial-list">
          <li><strong>Bagi kartu.</strong> Semua dapat 2 kartu, lalu taruhan pertama.</li>
          <li><strong>Flop.</strong> Bandar buka 3 kartu, taruhan lagi.</li>
          <li><strong>Turn.</strong> Buka kartu ke-4, taruhan lagi.</li>
          <li><strong>River.</strong> Buka kartu ke-5, taruhan terakhir.</li>
          <li><strong>Adu kartu.</strong> Yang masih bertahan buka kartu. Paling kuat ambil pot.</li>
        </ol>
        <p>Kalau semua lawan fold, kamu langsung menang tanpa buka kartu.</p>
      </>
    ),
  },
  {
    title: 'Pilihan waktu giliran kamu',
    content: (
      <>
        <dl className="tutorial-moves">
          <div><dt className="badge badge-check">Check</dt><dd>lewat, tanpa nambah chip</dd></div>
          <div><dt className="badge badge-call">Call</dt><dd>samain taruhan lawan</dd></div>
          <div><dt className="badge badge-raise">Raise</dt><dd>naikin taruhan</dd></div>
          <div><dt className="badge badge-allin">All-in</dt><dd>taruh semua chip kamu</dd></div>
          <div><dt className="badge badge-fold">Fold</dt><dd>nyerah, tunggu kartu berikutnya</dd></div>
        </dl>
        <p>
          Waktu mikirnya <strong>10 detik</strong>. Kalau habis, kamu otomatis check atau fold. Dua
          kali kehabisan waktu, kamu dianggap istirahat sampai menekan "Main lagi".
        </p>
      </>
    ),
  },
  {
    title: 'Urutan kartu, dari yang terkuat',
    content: (
      <ol className="tutorial-hands">
        {HANDS.map(([name, cards, meaning]) => (
          <li key={name}>
            <span><strong>{name}</strong>{meaning}</span>
            <CardRow cards={cards} />
          </li>
        ))}
      </ol>
    ),
  },
  {
    title: 'Pair-nya dari mana?',
    content: (
      <>
        <div className="tutorial-example">
          <span>Kartu kamu</span>
          <CardRow cards={['8s', 'Jh']} />
          <span>Kartu meja</span>
          <CardRow cards={['2d', '5s', 'Kd', '5h', '3c']} highlighted={['5s', '5h']} />
        </div>
        <p>
          Kartu kamu tidak berpasangan, tapi di meja ada dua angka 5. Hasilnya tetap{' '}
          <strong>One Pair 5</strong>, dan semua pemain juga punya pair itu. Penentunya jadi kartu
          terbesar masing-masing.
        </p>
        <p>Kartu yang membentuk susunan kamu selalu diberi garis emas.</p>
      </>
    ),
  },
  {
    title: 'Taruhan wajib (blind)',
    content: (
      <>
        <p>
          Tiap kartu dibagi, dua pemain setelah tanda <abbr className="dealer-button">D</abbr>{' '}
          wajib menaruh chip dulu. Giliran wajibnya berputar.
        </p>
        <p>
          Jumlahnya mulai dari 10 dan 20, lalu naik tiap {HANDS_PER_BLIND_LEVEL} kali bagi kartu.
          Jadi jangan kelamaan nunggu kartu bagus.
        </p>
      </>
    ),
  },
  {
    title: 'Ramein mejanya',
    content: (
      <ul className="tutorial-tools">
        <li><Icon name="smile" /><span>Ejek lawan pakai emote.</span></li>
        <li><Icon name="mic" /><span>Nyalakan mic buat ngobrol langsung.</span></li>
        <li><Icon name="share" /><span>Ajak teman lewat link meja.</span></li>
        <li><Icon name="sound" /><span>Atur musik dan efek suara.</span></li>
        <li><Icon name="help" /><span>Buka tutorial ini lagi kapan saja.</span></li>
      </ul>
    ),
  },
];

export function Tutorial({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = STEPS[index] as (typeof STEPS)[number];
  const isLast = index === STEPS.length - 1;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="dialog tutorial" aria-labelledby="tutorial-title" onClose={onClose}>
      <div className="tutorial-progress">
        <progress max={STEPS.length} value={index + 1} aria-label="Kemajuan tutorial" />
        <button type="button" className="text-button" onClick={() => dialog.current?.close()}>
          Lewati
        </button>
      </div>
      <h2 id="tutorial-title">{step.title}</h2>
      <div key={index} className="tutorial-content">{step.content}</div>
      <div className="tutorial-actions">
        <button
          type="button"
          className="button"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          Kembali
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => (isLast ? dialog.current?.close() : setIndex(index + 1))}
        >
          {isLast ? 'Gas main!' : 'Lanjut'}
        </button>
      </div>
    </dialog>
  );
}

export function TutorialButton() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Cara main"
        title="Cara main"
        onClick={() => setIsOpen(true)}
      >
        <Icon name="help" />
      </button>
      {isOpen && <Tutorial onClose={() => setIsOpen(false)} />}
    </>
  );
}
