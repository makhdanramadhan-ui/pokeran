# Pokeran

Main di https://pokeran.lynx-akhdan.workers.dev

Texas Hold'em di browser untuk 2 sampai 10 orang, di HP maupun laptop. Tanpa login: buat meja, bagikan link atau kodenya, isi nama, main.

Chip gratis dari game dan tidak punya nilai uang. Tidak ada pembelian, deposit, atau penarikan.

## Aturan

- Tiap pemain mulai dengan 1.000 chip. Blind 10/20.
- Bandar membagikan 2 kartu ke tiap pemain dan membuka 5 kartu bersama.
- Chip habis bisa diisi ulang 1.000 setelah ronde selesai.
- Waktu berpikir 30 detik. Lewat dari itu otomatis check atau fold, lalu pemain istirahat sampai menekan "Main lagi".
- Kalau koneksi putus, kursi dan chip tetap tersimpan di browser yang sama.
- Kursi pemain yang terputus bisa diambil pemain baru kalau meja penuh.
- Meja dihapus setelah kosong sekitar 6 jam.

## Struktur

| Folder | Isi |
| --- | --- |
| `shared/` | Aturan permainan, penilaian kartu, dan format pesan |
| `worker/` | Cloudflare Worker, satu Durable Object per meja |
| `src/` | Antarmuka React |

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
