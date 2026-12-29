# Pokeran Yuk!

Main di https://pokeran.lynx-akhdan.workers.dev

Main kartu bareng teman di browser, di HP maupun laptop. Tanpa login: pilih mode, buat meja, bagikan link atau kodenya, isi nama, main.

- **Texas Hold'em**: 2 sampai 10 orang, pakai chip gratis.
- **Poker** (capsa banting): 2 sampai 4 orang, tanpa chip dan taruhan.
- **Kartu Kejujuran**: 3 sampai 10 orang, tebak kartu lawan dan kumpulkan empat kembar.

Semua mode bisa dimainkan online atau lawan AI dengan tingkat Easy, Medium, dan Hard.

Chip gratis dari game dan tidak punya nilai uang. Tidak ada pembelian, deposit, atau penarikan. Bandarnya sengaja berbentuk iblis sebagai pengingat bahwa judi sungguhan itu haram.

## Aturan Texas Hold'em

- Tiap ronde semua pemain mulai dengan 1.000 chip.
- Bandar membagikan 2 kartu ke tiap pemain dan membuka 5 kartu bersama.
- Chip habis berarti gugur dan menonton sampai ronde selesai.
- Orang terakhir yang masih punya chip dapat 1 poin di leaderboard meja. Ronde berikutnya mulai otomatis, tanpa batas.
- Pemain yang baru gabung di tengah ronde ikut mulai ronde berikutnya.
- Blind mulai 10/20 dan naik tiap 8 kali bagi kartu supaya ronde ada ujungnya.
- Pemain yang putus atau istirahat dilewati dan kehilangan 100 chip tiap kali bagi kartu. Begitu balik, ia langsung ikut pembagian berikutnya. Kalau lawan yang tersisa cuma satu dan sedang putus, potongannya jalan tiap 10 detik.
- Meja publik dan privat sama-sama tampil di daftar meja modenya. Meja privat ditandai gembok dan butuh pass key 4 karakter. Salah 5 kali berarti menunggu 1 menit.
- Waktu berpikir 10 detik. Lewat dari itu otomatis check atau fold. Dua kali berturut-turut, pemain dianggap istirahat sampai menekan "Main lagi".
- Kalau koneksi putus, kursi dan chip tetap tersimpan di browser yang sama.
- Kursi pemain yang terputus bisa diambil pemain baru kalau meja penuh.
- Meja dihapus setelah kosong sekitar 6 jam.

## Aturan Poker (capsa banting)

- Tiap pemain dapat 13 kartu. Yang pertama habis dapat 1 poin, lalu ronde baru mulai otomatis.
- Urutan angka: 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2. Urutan lambang: wajik, keriting, hati, sekop.
- Pemegang kartu terkecil yang dibagikan jalan pertama dan wajib menyertakannya.
- Yang sah: satu kartu, pair, tris, atau lima kartu (straight, flush, full house, bom, straight flush). Kartu 2 tidak boleh dipakai di straight.
- Lawan dengan jenis yang sama dan lebih tinggi, atau pass. Yang pass menunggu putaran baru. Kalau semua pass, pemain terakhir bebas memulai.
- Bom adalah empat angka sama, boleh ditambah satu kartu bebas. Bom membantai kartu 2, pair 2, dan tris 2: yang menaruhnya langsung kalah di ronde itu.
- Waktu berpikir 20 detik. Lewat dari itu otomatis pass, atau mengeluarkan kartu terkecil kalau sedang memulai.
- Pemain yang putus otomatis pass dan langsung bisa main lagi begitu kembali.

## Aturan Kartu Kejujuran

- 52 kartu tanpa joker. 3 sampai 5 pemain dapat 5 kartu, 6 pemain dapat 4, 7 sampai 10 pemain dapat 3.
- Pemain yang mendapat giliran menunjuk satu lawan dan menanyakan satu kartu: angkanya harus ia pegang, lambangnya harus yang belum ia punya.
- Server yang menjawab, jadi tidak ada yang bisa berbohong. Kalau ada, kartunya langsung pindah dan penanya boleh bertanya lagi. Kalau tidak ada, penanya mengambil 1 kartu dari tumpukan dan giliran pindah.
- Empat kartu dengan angka sama menjadi 1 set. Setelah 13 set terkumpul, pemilik set terbanyak dapat 1 poin. Kalau seri, semuanya dapat 1 poin.
- Pemain yang kartunya habis mengambil 1 kartu saat gilirannya, selama tumpukan masih ada.
- Kartu milik pemain yang keluar dikembalikan ke tumpukan.
- Waktu berpikir 20 detik. Lewat dari itu, pertanyaannya dipilih acak.

## Lawan AI

- AI berjalan di server dan hanya memakai kartunya sendiri serta informasi yang terlihat di meja.
- Hold'em: AI memperkirakan peluang menang dengan simulasi. Easy sering salah hitung, Hard menghitung harga taruhan dan sesekali menggertak.
- Poker: Easy asal keluar, Medium memilih kartu terendah yang sah, Hard merencanakan sisa kartunya.
- Kartu Kejujuran: Easy lebih sering menebak acak, Medium mengingat 10 pertanyaan terakhir, Hard mengingat semuanya.
- Permainan dijeda selama tidak ada pemain manusia yang aktif.

## Fitur

- Meja kasino 3D dengan bandar dan karakter pemain (three.js).
- Voice chat antar pemain lewat WebRTC. Suara tidak melewati server game.
- Emote untuk mengejek lawan, musik santai, dan efek suara tiap aksi.
- Tutorial untuk pengunjung baru, bisa dilewati dan dibuka lagi dari tombol tanda tanya.

## Struktur

| Folder | Isi |
| --- | --- |
| `shared/` | Aturan permainan, penilaian kartu, dan format pesan |
| `worker/` | Cloudflare Worker, satu Durable Object per meja dan satu untuk daftar meja |
| `src/` | Antarmuka React |

Situs ini juga PWA, jadi bisa dipasang sebagai aplikasi lewat tombol "Download aplikasi" di halaman depan.

Kartu dikocok di server dengan `crypto.getRandomValues`. Browser hanya menerima kartu miliknya sendiri sampai kartu dibuka.

## Menjalankan

Butuh Node.js 24 atau lebih baru.

```sh
npm install
npm run dev
```

## Pemeriksaan

```sh
npm run typecheck
npm run lint
npm test
```

## Deploy

```sh
npx wrangler login
npm run deploy
```

Voice chat memakai STUN. Di sebagian jaringan seluler, sambungan langsung antar pemain diblokir dan butuh relay TURN. Buat TURN key di dashboard Cloudflare (Realtime), lalu simpan sebagai secret:

```sh
npx wrangler secret put TURN_KEY_ID
npx wrangler secret put TURN_KEY_API_TOKEN
```

## Kredit aset

| Aset | Pembuat | Lisensi |
| --- | --- | --- |
| Karakter dan mesin kasino (Mini Characters, Mini Arcade), suara kartu dan chip (Casino Audio), suara tombol (Interface Sounds) | [Kenney](https://kenney.nl) | CC0 |
| Musik "Chill (Loopable)" dan "Jazz improvisation looped" | [Alex McCulloch / Pro Sensory](https://opengameart.org/users/pro-sensory) | CC0 |
| Musik "Coffee House Bump" | [oatcog](https://opengameart.org/content/coffee-house-bump) | CC0 |
| Rekaman emote: tawa, tangis, ayam, marah, alarm, tepuk tangan, menguap | [Joseph Sardin, BigSoundBank](https://bigsoundbank.com) | CC0 |
| Sorakan "Cheers" | [AuraVoice](https://opengameart.org/content/cheers-0) | CC0 |
| Tawa "Maniacal Laughter Pack 1" | [Nocturnal_Vanguard](https://opengameart.org/content/maniacal-laughter-pack-1) | CC0 |
| "OoOoOoOoOoOoOo" | [OpenGameArt](https://opengameart.org/content/oooooooooooooo) | CC0 |
| Free Crowd Cheering Sounds, dipotong dan dicampur | [Gregor Quendel](https://gregorquendel.com) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Suara bom, salah tebak, dan pindah layar | Dibuat sendiri dengan sintesis | CC0 |
| Teriakan "All in!", disintesis dengan [Piper](https://github.com/OHF-Voice/piper1-gpl) dari suara LibriTTS-R | [LibriTTS-R](http://www.openslr.org/141/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
