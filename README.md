# Capstone Project Blockchain — Topik 2: E-Delivery Order
**Repositori:** https://github.com/nathasa17/capstone-e-delivery-order

Proyek ini mengimplementasikan **E-Delivery Order** berbasis **Solidity** dan **Hardhat** untuk memastikan satu izin pengambilan barang tidak dapat digunakan dua kali. Hak tiap peran dan transisi status (`Belum terbit → Aktif → Digunakan`) ditegakkan langsung di *smart contract* (`contracts/EDeliveryOrder.sol`), bukan hanya di UI.

> **Batas bukti:** status `Digunakan` hanya membuktikan bahwa izin digital ditandai terpakai oleh alamat operator gudang yang ditunjuk. Status itu **bukan bukti barang fisik sudah diambil**. Seluruh akun dan data di repositori ini bersifat **sintetis**.

## Dokumen

| Dokumen | Isi |
| :--- | :--- |
| [`docs/DESAIN_SATU_HALAMAN.md`](docs/DESAIN_SATU_HALAMAN.md) · [PDF](docs/Desain_Satu_Halaman_E_Delivery_Order.pdf) | Masalah, aktor dan izin, alur status, data on-chain/off-chain, asumsi kepercayaan, perbandingan dengan database ber-audit log |
| [`docs/EVALUASI_DAN_DEMO.md`](docs/EVALUASI_DAN_DEMO.md) | Telaah risiko dan kekurangan pengujian beserta perbaikan dan uji ulang, metode pengukuran, rundown demo 8 menit |
| [`docs/hasil-benchmark.md`](docs/hasil-benchmark.md) · [JSON](docs/hasil-benchmark.json) | Data mentah, median, rentang, dan batas hasil pengukuran gas dan waktu submit-ke-receipt |

## Struktur repositori

```text
capstone-e-delivery-order/
├── contracts/
│   └── EDeliveryOrder.sol          # Kontrak utama: 2 peran, 3 status, custom error, event
├── data/
│   └── dummy-orders.json           # Data izin sintetis untuk seed deploy
├── scripts/
│   ├── deploy.js                   # Deploy, seed data dummy, tulis frontend/contract-config.json
│   └── benchmark.js                # Gas dan waktu submit-ke-receipt (5 ulangan x 2 operasi)
├── test/
│   └── EDeliveryOrder.test.js      # Tes otomatis: sukses, tolak aktor, tolak aturan, evaluasi
├── frontend/
│   ├── index.html                  # UI demo
│   ├── style.css
│   └── app.js                      # Ethers.js ke node Hardhat lokal atau MetaMask
├── docs/                           # Desain, evaluasi, hasil benchmark
├── hardhat.config.js
├── package.json
└── package-lock.json               # Dependency lock (wajib ikut di-commit)
```

## Cara menjalankan ulang

### Prasyarat
- Node.js v18 atau lebih baru dan npm v9 atau lebih baru
- Koneksi internet saat pertama kali menjalankan `npm install`, saat Hardhat mengunduh kompiler Solidity, dan saat membuka UI (library Ethers.js dimuat dari CDN)

### 1. Instal dependensi
```bash
npm install
```
Versi dependensi dikunci oleh `package-lock.json`.

### 2. Kompilasi dan jalankan tes otomatis
```bash
npm run compile
npm test
```
Tes mencakup:
1. **Sukses:** `Belum terbit → Aktif → Digunakan`, dengan tx hash, receipt, event, dan state akhir.
2. **Penolakan karena aktor:** prasyarat bisnis valid (izin Aktif). Akun lain, penerbit, dan operator gudang yang bukan operator izin tersebut ditolak dengan `BukanOperatorSah`; akun bukan penerbit ditolak dengan `BukanPenerbit`. State tetap dan tidak ada event yang dipancarkan.
3. **Penolakan karena aturan:** aktor berwenang ditolak saat memakai izin dua kali (`IzinSudahDigunakan`), menerbitkan ID yang sudah terdaftar atau sudah digunakan (`IdIzinSudahTerdaftar`), dan memakai izin yang belum terbit (`IzinBelumTerbit`).
4. **Evaluasi risiko kontrak:** `OperatorSamaDenganPenerbit`, operator `0x0`, serta ID dan referensi kosong.
5. **Evaluasi pengujian:** gas dan harga efektif identik di ulangan yang setara.

### 3. Jalankan pengukuran
```bash
npm run benchmark
```
Hasilnya tersimpan otomatis di `docs/hasil-benchmark.md` dan `docs/hasil-benchmark.json`. Latensi yang terukur adalah latensi jaringan lokal dan tidak boleh disamakan dengan finality jaringan produksi.

### 4. Jalankan demo dengan UI
Buka tiga terminal di folder proyek:

```bash
# Terminal 1: node blockchain lokal
npm run node

# Terminal 2: deploy kontrak dan seed data dummy
npm run deploy:local

# Terminal 3: server UI
npm run ui
```

Buka `http://127.0.0.1:3000`. Pada mode **Hardhat localhost**, peran dipilih lewat tombol **Penerbit**, **Operator gudang A**, **Operator gudang B**, dan **Akun lain**, tanpa konfigurasi MetaMask.

Jika node Hardhat dimatikan dan dijalankan ulang, jalankan `npm run deploy:local` lagi agar alamat kontrak di UI diperbarui.

## Tutorial demo 8 menit

### Persiapan
1. Jalankan `npm run benchmark` sekali agar `docs/hasil-benchmark.md` berisi angka mesin demo.
2. Pastikan tiga terminal di atas aktif.
3. Siapkan tiga jendela: PDF desain, browser UI di `http://127.0.0.1:3000`, dan `docs/hasil-benchmark.md`.

### Menit 0–1 · Masalah dan desain · *Dramasthi*
1. Tampilkan `docs/Desain_Satu_Halaman_E_Delivery_Order.pdf`.
2. Jelaskan masalah: izin pengambilan yang sama tidak boleh dipakai dua kali oleh penerbit dan gudang.
3. Tunjukkan dua peran dan alur `Belum terbit → Aktif → Digunakan` yang ditegakkan di kontrak.
4. Tegaskan batas bukti: `Digunakan` bukan bukti barang fisik diambil.

### Menit 1–4 · Alur sukses · *Nabila*
1. Klik peran **Penerbit**. Isi ID `DO-2026-004`, referensi `SINTETIS-Karton Komponen (20 Box)`, pilih **Operator A**, lalu klik **Terbitkan izin**.
2. Tunjukkan kartu hijau pada **Hasil transaksi**: tx hash, blok, gas, event `IzinDiterbitkan`, dan status `Belum terbit → Aktif`.
3. Klik peran **Operator gudang A**. Pilih `DO-2026-004` di daftar izin (atau ketik ID lalu klik **Periksa**) dan pastikan strip status berada di **Aktif**.
4. Klik **Tandai izin digunakan**. Tunjukkan kartu hijau dengan event `IzinDigunakan`, strip status bergeser ke **Digunakan**, dan **Riwayat event** bertambah.

### Menit 4–6 · Dua penolakan · *Gamaliel*
1. **Penolakan karena aktor** (prasyarat bisnis valid): pilih `DO-2026-002` (Aktif, milik Operator A), ganti ke peran **Akun lain**, klik **Tandai izin digunakan**. Tunjukkan kartu merah: `BukanOperatorSah`, tanpa receipt (ditolak sebelum broadcast), dan status tetap Aktif.
2. **Penolakan karena aturan** (aktor berwenang): pilih `DO-2026-004` (Digunakan), ganti ke **Operator gudang A**, klik tombol yang sama. Tunjukkan kartu merah: `IzinSudahDigunakan`, dan status tetap Digunakan.

### Menit 6–8 · Pengukuran dan keputusan · *Ferdian*
1. Di terminal, jalankan `npm test` dan tunjukkan seluruh tes lulus.
2. Buka `docs/hasil-benchmark.md`: bacakan gas, median, rentang, dan biaya eksekusi untuk `terbitkanIzin()` dan `gunakanIzin()`.
3. Jelaskan temuan evaluasi: harga gas yang tidak setara antar-ulangan, perbaikannya, dan hasil uji ulang (lihat `docs/EVALUASI_DAN_DEMO.md`).
4. Tegaskan batas hasil: latensi lokal bukan finality produksi.
5. Tutup dengan keputusan: bila penerbit dan gudang satu organisasi, database ber-audit log lebih tepat; smart contract relevan bila keduanya organisasi berbeda yang tidak mau saling menjadi administrator.

## Keterbatasan yang diketahui

- Tidak ada fungsi batal atau ganti operator. Izin yang diterbitkan untuk alamat operator yang salah akan Aktif selamanya.
- Larangan penerbit menunjuk dirinya sendiri hanya memeriksa alamat, sehingga bisa dilewati dengan alamat kedua.
- Pengukuran dilakukan di jaringan lokal dengan base fee yang dipatok 0 agar kondisi setara. Biaya ETH di laporan hanya contoh perhitungan, bukan perkiraan biaya produksi.

Penjelasan lengkap ada di `docs/DESAIN_SATU_HALAMAN.md` dan `docs/EVALUASI_DAN_DEMO.md`.

## Kontribusi per anggota

| No | NIM | Nama | Kontribusi |
| :---: | :--- | :--- | :--- |
| 1 | `2313000002` | **Dramasthi Syahbani Putra Sigit** (Ketua) | Koordinasi tim, perancangan dan implementasi kontrak (`EDeliveryOrder.sol`), skrip deploy (`scripts/deploy.js`), desain satu halaman. Presenter menit 0–1. |
| 2 | `2313000004` | **Ferdian Dwi Fitama** | Suite tes otomatis (`test/EDeliveryOrder.test.js`), skrip pengukuran gas dan latensi (`scripts/benchmark.js`). Presenter menit 6–8. |
| 3 | `2313000005` | **Nabila Shandy Nathasa** | Antarmuka web (`frontend/`), integrasi Ethers.js ke node lokal Hardhat, data sintetis (`data/dummy-orders.json`). Presenter menit 1–4. |
| 4 | `2313000020` | **Gamaliel Lamindo Manurung** | Telaah risiko *separation of duties* dan uji ulang, dokumentasi (`README.md`, `docs/EVALUASI_DAN_DEMO.md`), skenario demo. Presenter menit 4–6. |

## Commit final

- **Hash commit final:** `696b7e0`
- **Tanggal commit:** `2026-12-16`

## Catatan penggunaan AI

AI digunakan sebagai alat bantu: Gemini untuk meninjau struktur kontrak dan *custom error*, membantu *debugging* skrip tes Hardhat dan integrasi Ethers.js di UI, serta merapikan tata bahasa dokumentasi; Claude (Anthropic) untuk meninjau kelengkapan repositori terhadap panduan, dokumen evaluasi, serta menambah tes. Seluruh alur bisnis, eksekusi tes dan benchmark, serta verifikasi akhir dilakukan dan dipahami oleh anggota tim.
