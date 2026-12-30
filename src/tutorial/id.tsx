import type { GameId } from '../../shared/games.ts';
import { HANDS_PER_BLIND_LEVEL } from '../../shared/table.ts';
import {
  CardRow,
  CombinationList,
  holdemHands,
  IconList,
  type Combination,
  type TutorialStep,
} from './parts.tsx';

const TOOLS_STEP: TutorialStep = {
  title: 'Ramein mejanya',
  content: (
    <IconList
      items={[
        ['smile', 'Ejek lawan pakai emote.'],
        ['mic', 'Nyalakan mic buat ngobrol langsung.'],
        ['headphones', 'Dengerin obrolan, atau matiin suara semua orang.'],
        ['chat', 'Nggak bisa ngomong? Ketik di chat meja.'],
        ['share', 'Ajak teman lewat link meja.'],
        ['sound', 'Atur musik, efek suara, dan bahasa.'],
        ['help', 'Buka tutorial ini lagi kapan saja.'],
      ]}
    />
  ),
};

const HANDS = holdemHands({
  'Royal Flush': '10 sampai A, lambang sama',
  'Straight Flush': 'berurutan, lambang sama',
  'Four of a Kind': 'empat angka sama',
  'Full House': 'tiga sama + sepasang',
  Flush: 'lima lambang sama',
  Straight: 'lima angka berurutan',
  'Three of a Kind': 'tiga angka sama',
  'Two Pair': 'dua pasang',
  'One Pair': 'sepasang',
  'High Card': 'tidak ada pasangan, kartu terbesar',
});

const HOLDEM_STEPS: TutorialStep[] = [
  {
    title: 'Tujuannya gampang',
    content: (
      <>
        <CardRow cards={['As', 'Ah', 'Kd']} />
        <p>
          Habisin chip semua lawan. Tiap ronde semua orang mulai dari{' '}
          <strong>chip gratis yang sama banyak</strong>. Jumlahnya diatur pembuat meja. Orang
          terakhir yang masih punya chip dapat <strong>1 poin</strong> di leaderboard, lalu ronde baru mulai lagi.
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
        <p>Kalau semua lawan fold, kamu langsung menang. Kartu kamu tetap dibuka 5 detik, jadi gertakan kamu bakal ketahuan.</p>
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
          Waktu mikirnya <strong>diatur pembuat meja</strong>. Kalau habis, kamu otomatis check
          atau fold. Dua kali kehabisan waktu, kamu dianggap istirahat sampai menekan "Main lagi".
        </p>
      </>
    ),
  },
  {
    title: 'Urutan kartu, dari yang terkuat',
    content: <CombinationList combinations={HANDS} />,
  },
  {
    title: 'Pair-nya punya siapa?',
    content: (
      <>
        <div className="tutorial-example">
          <span>Kartu kamu</span>
          <CardRow cards={['8s', 'Jh']} highlighted={['Jh']} />
          <span>Kartu meja</span>
          <CardRow cards={['2d', '5s', 'Kd', '5h', '3c']} />
        </div>
        <p>
          Dua angka 5 itu <strong>punya bandar</strong> dan kepakai semua orang, jadi bukan pair
          kamu. Kamu masih <strong>High Card J</strong>. Baru jadi One Pair kalau di meja keluar 8
          atau J.
        </p>
        <p>
          Susunannya sama kuat? Yang menang <strong>kicker</strong>, yaitu kartu tertinggi berikutnya.
          Kalau lima kartunya sama semua, pot dibagi rata.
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

const FIVE_CARD_PLAYS: Combination[] = [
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
          Main <strong>pas 4 orang</strong>, masing-masing dapat <strong>13 kartu</strong>, kecuali
          pembuat meja pilih 7 atau 10. Yang paling dulu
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
          <CardRow cards={['8d', '8h', '8c', '8s']} highlighted={['8s']} />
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
    content: <CombinationList combinations={FIVE_CARD_PLAYS} />,
  },
  {
    title: 'Jalannya permainan',
    content: (
      <ol className="tutorial-list">
        <li>
          Pemegang <strong>kartu terkecil</strong> jalan duluan dan wajib menyertakannya. Pembuat
          meja juga bisa kasih giliran pertama ke juara ronde lalu.
        </li>
        <li>
          Berikutnya harus keluarin <strong>jenis yang sama tapi lebih tinggi</strong>. Pair lawan
          pair, lima kartu lawan lima kartu.
        </li>
        <li>
          Mau nahan kartu? <strong>Pass</strong>, lalu tunggu putaran baru. Kalau nggak punya yang
          lebih tinggi, kamu otomatis pass.
        </li>
        <li>Semua lawan pass? Yang terakhir keluarin kartu bebas mulai lagi.</li>
        <li>
          Waktu mikir <strong>diatur pembuat meja</strong>. Kalau habis, otomatis pass atau kartu
          terkecil yang keluar.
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
        <IconList
          items={[
            ['cards', 'Ketuk kartu buat milih, ketuk lagi buat batal.'],
            ['help', <><strong>Saran</strong> milihin kartu paling hemat.</>],
            ['trophy', <><strong>Keluarin</strong> nyala kalau pilihan kamu sah.</>],
          ]}
        />
        <p>Kalau koneksi putus, AI mainin kartu kamu dulu. Balik sebelum 20 detik ya, lewat dari itu kamu dikeluarin.</p>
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
          <dd>kartunya pindah ke kamu, dan kamu boleh nanya lagi</dd>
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
          Semua pertanyaan kelihatan di meja selama 3 detik sebelum dijawab. Kalau Budi nanya J sekop, berarti{' '}
          <strong>Budi pasti pegang J</strong>. Giliran kamu, rebut J-nya!
        </p>
        <p>
          Waktu mikir <strong>diatur pembuat meja</strong>. Kalau habis, tebakannya dipilih acak.
        </p>
        <p>Kartu kamu habis padahal tumpukan masih ada? Kamu otomatis ambil 1 kartu.</p>
      </>
    ),
  },
  TOOLS_STEP,
];

export const ID_TUTORIALS: Record<GameId, TutorialStep[]> = {
  holdem: HOLDEM_STEPS,
  banting: BANTING_STEPS,
  honesty: HONESTY_STEPS,
};
