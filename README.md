# SnapProof

Aplikasi web untuk menangkap screenshot, menghitung SHA-256 dan dHash, lalu
mendaftarkan hash-nya ke blockchain. Gambar **tidak** disimpan on-chain, tidak
memakai IPFS, dan tidak membutuhkan backend penyimpanan.

Stack: Next.js 16, TypeScript, Tailwind CSS, ethers.js v6, Solidity, Hardhat 3,
MetaMask, Polygon Amoy (atau Hardhat lokal untuk pengembangan).

## Cara kerja

1. Pengguna menarik screenshot ke area unggah, memilih file, atau menangkap
   layar langsung melalui `getDisplayMedia`.
2. File dibaca sepenuhnya di browser; tidak ada gambar yang dikirim ke server.
3. Sistem menghitung SHA-256 (identitas utama) dan dHash 64-bit (kemiripan visual).
4. Hash didaftarkan ke smart contract `SnapProofRegistry`.
5. Proof link `/proof/<fileHash>` dan QR code dibagikan.
6. Penerima mengunggah screenshot ke `/verify`; sistem mencocokkan hash on-chain.

Status verifikasi:

| Status | Arti |
|---|---|
| `Verified` | SHA-256 file sama persis dengan hash on-chain |
| `Modified / Re-encoded` | Hash berbeda, tetapi dHash dekat (indikasi kemiripan) |
| `Unregistered` | Tidak ada proof yang cocok |
| `Suspicious` | File tidak cocok dengan proof link yang sedang diperiksa |

## Struktur proyek

```text
snapproof/
├─ app/
│  ├─ page.tsx                  # beranda
│  ├─ capture/page.tsx          # unggah/tangkap layar + registrasi
│  ├─ verify/                   # verifikasi (client + Suspense)
│  ├─ proof/[hash]/             # proof link publik
│  └─ my-proofs/page.tsx        # proof milik wallet
├─ components/                  # header, wallet, status, copy
├─ lib/
│  ├─ hash.ts                   # SHA-256 (Web Crypto)
│  ├─ dhash.ts                  # dHash 64-bit + Hamming
│  └─ contract.ts               # ABI, RPC, baca/tulis kontrak
├─ contracts/SnapProofRegistry.sol
├─ scripts/
│  ├─ deploy.ts                 # deploy kontrak
│  ├─ smoke-test.ts             # uji kontrak in-memory
│  └─ status.ts                 # diagnostik RPC + kontrak
├─ hardhat.config.ts
└─ .env.local.example
```

## Prasyarat

- Node.js 20.9 atau lebih baru (diuji dengan Node 24).
- npm.
- Browser desktop modern (Chrome, Edge, atau Firefox).
- MetaMask.

Unggah file bekerja di semua browser modern. Tombol **Tangkap layar**
membutuhkan dukungan `getDisplayMedia`; jika tidak tersedia, gunakan unggah
file.

## Menjalankan lokal (Hardhat)

### 1. Instal dependensi

```bash
npm install
```

### 2. Jalankan node Hardhat

Buka terminal pertama:

```bash
npm run node:local
```

Node berjalan di `http://127.0.0.1:8545` dengan chain ID `31337`. Terminal ini
akan menampilkan daftar akun testing beserta private key-nya.

> Node Hardhat bersifat sementara. Setiap kali dihentikan, seluruh state
> (termasuk proof) hilang. Deploy ulang setelah node dinyalakan kembali.

### 3. Deploy kontrak

Buka terminal kedua:

```bash
npm run deploy:local
```

Salin alamat kontrak yang tercetak ke `.env.local`:

```env
NEXT_PUBLIC_CONTRACT_ADDRESS=0x...
```

Jika `.env.local` belum ada, salin dari contoh:

```bash
copy .env.local.example .env.local
```

### 4. Jalankan aplikasi

```bash
npm run dev
```

Buka <http://localhost:3000>.

### 5. Siapkan MetaMask untuk Hardhat

1. Tambahkan jaringan:
   - Nama: `Hardhat Local`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Simbol: `ETH`
2. Impor salah satu private key dari output `npm run node:local` (misalnya
   Account #0) ke MetaMask. Akun ini memiliki 10.000 ETH testing.
3. Pastikan jaringan aktif adalah `Hardhat Local`.

**Peringatan:** private key Hardhat adalah key publik yang diketahui. Jangan
pernah memakainya di jaringan asli atau mengirim aset nyata ke alamat tersebut.

Jika transaksi gagal dengan error nonce setelah node di-restart, buka
MetaMask → Settings → Advanced → Clear activity tab data, lalu coba lagi.

### 6. Memberi saldo akun MetaMask baru (opsional)

Akun MetaMask yang baru dibuat tidak otomatis memiliki ETH. Di jaringan lokal,
isi saldonya dari Hardhat Account #0 dengan skrip berikut (node harus berjalan):

```bash
npm run fund -- 0xALAMAT_AKUN_BARU
npm run fund -- 0xALAMAT_AKUN_BARU 500
```

- Argumen pertama adalah alamat tujuan; argumen kedua (opsional) adalah jumlah
  ETH, default `100`.
- Skrip hanya mau berjalan pada chain `31337`, sehingga aman dari salah kirim
  ke testnet/mainnet.
- Pengirim default adalah Hardhat Account #0. Untuk memakai akun lain, set
  `HARDHAT_FUNDER_KEY` di `.env.local`.
- Saldo hasil funding **hilang saat node di-restart**. Jalankan ulang perintah
  ini setiap kali node dinyalakan kembali.

Untuk perangkat lain di jaringan lokal, arahkan RPC MetaMask ke
`http://<IP-LAN-laptop-server>:8545` dan jalankan skrip ini di laptop server.
Skrip memakai `NEXT_PUBLIC_RPC_URL` dari `.env.local`, jadi pastikan nilainya
masih menunjuk ke node lokal.

## Menjalankan di Ethereum Sepolia (kontrak testnet, app tetap lokal)

Cocok untuk demo: frontend tetap di `http://localhost:3000`, tetapi kontrak dan
transaksi memakai Sepolia.

1. Siapkan RPC Sepolia (Alchemy/Infura/dll) dan wallet testing yang sudah punya
   Sepolia ETH.
2. Tambahkan variabel deploy di `.env.local`:

```env
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
SEPOLIA_PRIVATE_KEY=0xPRIVATE_KEY_WALLET_TESTING
```

3. Deploy kontrak:

```bash
npm run deploy:sepolia
```

4. Ubah `NEXT_PUBLIC_*` di `.env.local` agar app lokal menunjuk ke Sepolia:

```env
NEXT_PUBLIC_CHAIN_ID=11155111
NEXT_PUBLIC_CHAIN_NAME=Sepolia
NEXT_PUBLIC_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
NEXT_PUBLIC_CONTRACT_ADDRESS=0xALAMAT_HASIL_DEPLOY
NEXT_PUBLIC_BLOCK_EXPLORER=https://sepolia.etherscan.io
```

5. Restart app:

```bash
npm run dev
```

6. Buka `http://localhost:3000`, connect MetaMask. Aplikasi akan meminta
   pindah/tambah jaringan Sepolia. Registrasi butuh Sepolia ETH; verifikasi
   publik tetap bisa tanpa wallet.

Catatan: proof link akan berupa `http://localhost:3000/proof/...` sehingga
hanya bisa dibuka di mesin demo. Untuk link publik, frontend juga perlu di-deploy.

## Menjalankan di Polygon Amoy

1. Tambahkan jaringan di MetaMask:
   - Nama: `Polygon Amoy`
   - RPC: `https://rpc-amoy.polygon.technology`
   - Chain ID: `80002`
   - Simbol: `POL`
   - Explorer: `https://amoy.polygonscan.com`
2. Ambil POL testnet dari faucet Polygon Amoy.
3. Isi variabel berikut di `.env.local`:

```env
NEXT_PUBLIC_CHAIN_ID=80002
NEXT_PUBLIC_CHAIN_NAME=Polygon Amoy
NEXT_PUBLIC_RPC_URL=https://rpc-amoy.polygon.technology
NEXT_PUBLIC_BLOCK_EXPLORER=https://amoy.polygonscan.com
NEXT_PUBLIC_CONTRACT_ADDRESS=

AMOY_RPC_URL=https://rpc-amoy.polygon.technology
AMOY_PRIVATE_KEY=0xPRIVATE_KEY_WALLET_TESTING
```

4. Deploy:

```bash
npm run deploy:amoy
```

5. Salin alamat kontrak ke `NEXT_PUBLIC_CONTRACT_ADDRESS`, lalu jalankan ulang
   `npm run dev` atau build ulang.

## Perintah penting

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan aplikasi Next.js |
| `npm run build` | Build produksi |
| `npm run compile` | Kompilasi kontrak |
| `npm run node:local` | Node Hardhat lokal |
| `npm run deploy:local` | Deploy ke node lokal |
| `npm run deploy:sepolia` | Deploy ke Ethereum Sepolia |
| `npm run deploy:amoy` | Deploy ke Polygon Amoy |
| `npm run smoke` | Uji kontrak pada jaringan in-memory |
| `npm run fund -- 0xALAMAT [ETH]` | Isi saldo akun pada node lokal |
| `npx tsx scripts/status.ts` | Cek RPC, alamat kontrak, dan jumlah proof |

`npm run smoke` tidak menyentuh node lokal maupun testnet. Script ini menguji
registrasi, pembacaan proof, penolakan duplikat, dan penolakan hash kosong.

## Alur pengujian manual

1. **File asli** — buka `/capture`, tarik screenshot ke dropzone (atau pilih
   file), hubungkan wallet, lalu daftarkan. Catat waktu hashing dan konfirmasi
   transaksi. Tangkap layar langsung hanya opsi tambahan.
2. **Verifikasi asli** — buka proof link, klik verifikasi, unggah file yang sama.
   Hasil harus `Verified`.
3. **File diedit** — ubah satu bagian gambar (misalnya teks) dengan editor,
   unggah. Hash berubah; hasil bisa `Modified / Re-encoded` atau `Unregistered`
   tergantung besar perubahan.
4. **Kompresi ulang** — simpan ulang sebagai JPEG/WebP lalu unggah. Periksa
   apakah dHash masih mendeteksi kemiripan.
5. **File tidak terdaftar** — unggah screenshot lain. Hasil harus `Unregistered`.
6. **Proof link salah** — buka `/verify?proof=<hash-lain>`, unggah file yang
   valid. Hasil harus `Suspicious`.
7. **Duplikat** — coba daftarkan file yang sama dua kali. Kontrak harus menolak.
8. **Jaringan salah** — pindah MetaMask ke jaringan lain, coba daftarkan.
   Aplikasi harus meminta pindah ke jaringan target.

Catat waktu, gas, dan hasil setiap skenario untuk mengganti angka ilustratif di
BAB IV laporan.

## Batasan

- Hanya memverifikasi file yang pernah didaftarkan melalui SnapProof. Screenshot
  yang tidak pernah didaftarkan tidak memiliki proof.
- Tidak membuktikan kebenaran isi halaman; hanya integritas file dan waktu
  registrasi.
- dHash adalah indikator kemiripan, bukan detektor manipulasi yang presisi.
- Mekanisme first-to-register: pendaftar pertama suatu hash tercatat sebagai
  pemilik.
- Alamat wallet bersifat pseudonim, belum identitas legal.
- Prototipe memakai testnet; belum untuk bukti permanen produksi.
- `my-proofs` memindai seluruh registry (O(n)); untuk data besar perlu indeks
  event off-chain atau subgraph.

## Keamanan

- Gambar tidak pernah dikirim ke server; hashing dan capture berjalan di browser.
- Hanya hash, dHash, alamat, waktu, dan label yang tersimpan on-chain.
- Label dan hash bersifat publik dan permanen. Jangan menuliskan data pribadi di
  label.
- Smart contract belum diaudit. Lakukan audit sebelum penggunaan produksi.
