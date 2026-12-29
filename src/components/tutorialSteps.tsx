import type { ReactNode } from 'react';
import type { Card, HandName } from '../../shared/cards.ts';
import type { GameId } from '../../shared/games.ts';
import { HANDS_PER_BLIND_LEVEL, STARTING_CHIPS } from '../../shared/table.ts';
import { formatChips } from '../format.ts';
import { Icon } from './Icon.tsx';
import { PlayingCard } from './PlayingCard.tsx';

export interface TutorialStep {
  title: string;
  content: ReactNode;
}

function CardRow({ cards, highlighted = [] }: { cards: Card[]; highlighted?: Card[] }) {
  return (
    <span className="card-row">
      {cards.map((card) => (
        <PlayingCard key={card} card={card} isHighlighted={highlighted.includes(card)} />
      ))}
    </span>
  );
}

const TOOLS_STEP: TutorialStep = {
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
};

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

const HOLDEM_STEPS: TutorialStep[] = [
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
        <p>
          Chipnya cuma mainan, bukan uang asli. Bandarnya sengaja iblis, biar inget kalau{' '}
          <strong>judi beneran itu haram</strong>.
        </p>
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
  TOOLS_STEP,
];

const FIVE_CARD_PLAYS: [string, Card[], string][] = [
  ['Straight Flush', ['5h', '6h', '7h', '8h', '9h'], 'berurutan, lambang sama'],
  ['Bom', ['8d', '8c', '8h', '8s'], 'empat angka sama, boleh tambah 1 kartu bebas'],
  ['Full House', ['7d', '7c', '7h', 'Kc', 'Ks'], 'tiga sama + sepasang'],
  ['Flush', ['3d', '6d', '8d', 'Jd', 'Ad'], 'lima lambang sama'],
  ['Straight', ['6s', '7h', '8c', '9d', 'Ts'], 'lima angka berurutan, tanpa kartu 2'],
];

const BANTING_STEPS: TutorialStep[] = [
  {
    title: 'Cepat-cepatan habisin kartu',
    content: (
      <>
        <CardRow cards={['2s', 'Ah', 'Kd']} />
        <p>
          Main 2 sampai 4 orang, masing-masing dapat <strong>13 kartu</strong>. Yang paling dulu
          habis menang ronde dan dapat <strong>1 poin</strong>, lalu ronde baru mulai lagi.
        </p>
        <p>
          Nggak ada chip dan nggak ada taruhan. Bandarnya sengaja iblis, biar inget kalau{' '}
          <strong>judi beneran itu haram</strong>.
        </p>
      </>
    ),
  },
  {
    title: 'Kartu 2 paling tinggi',
    content: (
      <>
        <div className="tutorial-example">
          <span>Angka, dari terkecil: 3, 4, 5 sampai K, A, lalu 2</span>
          <CardRow cards={['3d', '9c', 'Kh', 'As', '2s']} highlighted={['2s']} />
          <span>Kalau angkanya sama, lihat lambang. Ini dari terkecil:</span>
          <CardRow cards={['8d', '8c', '8h', '8s']} highlighted={['8s']} />
        </div>
        <p>
          Kartu terkecil <strong>3 wajik</strong>, kartu terbesar <strong>2 sekop</strong>. Kartu 2
          sering disebut "poker".
        </p>
      </>
    ),
  },
  {
    title: 'Yang boleh dikeluarin',
    content: (
      <>
        <div className="tutorial-example">
          <span>Satu kartu</span>
          <CardRow cards={['Qh']} />
          <span>Pair, dua angka sama</span>
          <CardRow cards={['9d', '9s']} />
          <span>Tris, tiga angka sama</span>
          <CardRow cards={['5d', '5c', '5h']} />
        </div>
        <p>Selain itu ada kombinasi lima kartu. Lihat di halaman berikutnya.</p>
      </>
    ),
  },
  {
    title: 'Kombinasi lima kartu, dari yang terkuat',
    content: (
      <ol className="tutorial-hands">
        {FIVE_CARD_PLAYS.map(([name, cards, meaning]) => (
          <li key={name}>
            <span><strong>{name}</strong>{meaning}</span>
            <CardRow cards={cards} />
          </li>
        ))}
      </ol>
    ),
  },
  {
    title: 'Jalannya permainan',
    content: (
      <ol className="tutorial-list">
        <li>Pemegang <strong>kartu terkecil</strong> jalan duluan dan wajib menyertakannya.</li>
        <li>
          Berikutnya harus keluarin <strong>jenis yang sama tapi lebih tinggi</strong>. Pair lawan
          pair, lima kartu lawan lima kartu.
        </li>
        <li>Nggak punya atau mau nahan? <strong>Pass</strong>, lalu tunggu putaran baru.</li>
        <li>Semua lawan pass? Yang terakhir keluarin kartu bebas mulai lagi.</li>
        <li>
          Waktu mikir <strong>20 detik</strong>. Kalau habis, otomatis pass atau kartu terkecil yang
          keluar.
        </li>
      </ol>
    ),
  },
  {
    title: 'Awas kena bom!',
    content: (
      <>
        <div className="tutorial-example">
          <span>Lawan keluarin 2</span>
          <CardRow cards={['2s']} />
          <span>Kamu punya empat angka sama</span>
          <CardRow cards={['6d', '6c', '6h', '6s']} highlighted={['6d', '6c', '6h', '6s']} />
        </div>
        <p>
          <strong>Bantai!</strong> Yang naruh 2 langsung kalah dan keluar dari ronde itu. Berlaku
          juga buat pair 2 dan tris 2.
        </p>
      </>
    ),
  },
  {
    title: 'Cara pilih kartunya',
    content: (
      <>
        <ul className="tutorial-tools">
          <li><Icon name="cards" /><span>Ketuk kartu buat milih, ketuk lagi buat batal.</span></li>
          <li><Icon name="help" /><span><strong>Saran</strong> milihin kartu paling hemat.</span></li>
          <li><Icon name="trophy" /><span><strong>Keluarin</strong> nyala kalau pilihan kamu sah.</span></li>
        </ul>
        <p>Kalau koneksi putus, kamu otomatis pass. Begitu balik, langsung main lagi.</p>
      </>
    ),
  },
  TOOLS_STEP,
];

const HONESTY_STEPS: TutorialStep[] = [
  {
    title: 'Kumpulin empat kembar',
    content: (
      <>
        <CardRow cards={['Js', 'Jh', 'Jd', 'Jc']} />
        <p>
          Main 3 sampai 10 orang pakai 52 kartu tanpa joker. Tiap kali kamu punya empat kartu
          dengan angka yang sama, jadi <strong>1 set</strong>.
        </p>
        <p>
          Set terbanyak menang ronde dan dapat <strong>1 poin</strong>, lalu ronde baru mulai lagi.
        </p>
      </>
    ),
  },
  {
    title: 'Tunjuk orang, tanya kartunya',
    content: (
      <>
        <div className="tutorial-example">
          <span>Kartu kamu</span>
          <CardRow cards={['Jh', 'Kc', 'Ad']} highlighted={['Jh']} />
          <span>Karena punya J hati, kamu boleh tanya</span>
          <CardRow cards={['Js', 'Jd', 'Jc']} />
        </div>
        <p>
          Yang boleh ditanya cuma <strong>angka yang kamu pegang</strong> dengan lambang yang belum
          kamu punya. Salah pencet? Tekan Batal.
        </p>
      </>
    ),
  },
  {
    title: 'Nggak ada yang bisa bohong',
    content: (
      <dl className="tutorial-moves">
        <div>
          <dt className="badge badge-call">Ada</dt>
          <dd>kartunya langsung pindah ke kamu, dan kamu boleh nanya lagi</dd>
        </div>
        <div>
          <dt className="badge badge-fold">Gaada</dt>
          <dd>kamu ambil 1 kartu dari tumpukan, lalu giliran pindah</dd>
        </div>
      </dl>
    ),
  },
  {
    title: 'Dengerin pertanyaan lawan',
    content: (
      <>
        <p>
          Semua pertanyaan kelihatan di meja. Kalau Budi nanya J sekop, berarti{' '}
          <strong>Budi pasti pegang J</strong>. Giliran kamu, rebut J-nya!
        </p>
        <p>
          Waktu mikir <strong>20 detik</strong>. Kalau habis, tebakannya dipilih acak.
        </p>
        <p>Kartu kamu habis padahal tumpukan masih ada? Kamu otomatis ambil 1 kartu.</p>
      </>
    ),
  },
  TOOLS_STEP,
];

export const TUTORIAL_STEPS: Record<GameId, TutorialStep[]> = {
  holdem: HOLDEM_STEPS,
  banting: BANTING_STEPS,
  honesty: HONESTY_STEPS,
};
