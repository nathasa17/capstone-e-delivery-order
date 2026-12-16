# Evaluasi dan Panduan Demo 8 Menit — E-Delivery Order

## 1. Telaah risiko dan kekurangan pengujian

### 1.1 Kekurangan pengujian yang dipilih: kondisi pengukuran tidak setara

**Temuan.** Pada konfigurasi awal, benchmark (`scripts/benchmark.js`) menjalankan lima ulangan per operasi dengan kontrak baru dan panjang string yang sama, sehingga gas terpakai identik. Namun **harga efektif gas turun di setiap transaksi**. Jaringan Hardhat memakai EIP-1559 dan menurunkan base fee setiap blok yang hampir kosong. Akibatnya biaya eksekusi (`gas terpakai × harga efektif`) berbeda antar-ulangan walau operasinya sama. Syarat panduan, "kondisi setara", tidak terpenuhi, dan rentang biaya yang tercatat menyesatkan karena berasal dari penurunan base fee, bukan dari kontrak.

**Bukti sebelum perbaikan** (`terbitkanIzin()`, gas terpakai tetap 231.993):

| Ulangan | Harga efektif (wei) | Biaya eksekusi (ETH) |
| ---: | ---: | ---: |
| 1 | 1.769.011.068 | 0,000410398 |
| 2 | 1.518.157.844 | 0,000352202 |
| 3 | 1.349.133.534 | 0,000312990 |
| 4 | 1.235.245.352 | 0,000286568 |
| 5 | 1.158.507.764 | 0,000268766 |

Biaya turun sekitar 35% dari ulangan 1 ke ulangan 5 padahal kodenya tidak berubah. Pola yang sama muncul pada `gunakanIzin()` (gas 52.872, biaya 0,0000885 sampai 0,0000602 ETH).

Data mentah sebelum perbaikan: `hasil-benchmark-sebelum.md` dan `.json`.

**Perbaikan.**
1. Di `hardhat.config.js`, jaringan `hardhat` diberi `initialBaseFeePerGas: 0`. Base fee tetap 0, sehingga harga efektif hanya berisi tip tetap 1 gwei.
2. Ditambahkan tes otomatis **"5. Evaluasi Pengujian: Kondisi Pengukuran Setara"** di `test/EDeliveryOrder.test.js`. Tes ini menerbitkan izin pada lima kontrak baru dan memastikan gas terpakai dan harga efektif identik. Tes ini gagal pada konfigurasi lama, lulus pada konfigurasi baru, dan menjadi pengaman bila konfigurasi berubah lagi.

Saat menyusun tes ini ditemukan pula satu fakta tentang kontrak: penerbitan pertama pada sebuah kontrak lebih mahal daripada penerbitan berikutnya, karena menulis panjang array `_semuaKunciIzin` dari 0 ke 1. Karena itu pengukuran memakai kontrak baru di setiap ulangan.

**Hasil uji ulang.**

| | Tes otomatis | Harga efektif tiap ulangan (wei) | Biaya `terbitkanIzin()` (ETH) |
| :--- | :--- | :--- | :--- |
| Sebelum | 11 lulus, **1 gagal** (tes 5) | 1.769.011.068 turun ke 1.158.507.764 | 0,000410398 sampai 0,000268766 |
| Sesudah | **12 lulus** | 1.000.000.000 di semua ulangan | 0,000232012 di semua ulangan |

Cara mengulang bukti ini: hapus baris `initialBaseFeePerGas: 0`, jalankan `npm test` (tes 5 gagal), kembalikan barisnya, jalankan `npm test` lagi (semua lulus).

**Batas hasil.** Harga 1 gwei adalah nilai buatan lingkungan uji, bukan harga jaringan sungguhan. Biaya ETH di laporan hanya contoh perhitungan `gas × harga efektif` untuk membandingkan operasi, bukan perkiraan biaya produksi.

### 1.2 Risiko kontrak: separation of duties dan input tidak valid

Pada rancangan awal, `terbitkanIzin()` hanya memeriksa pemanggil dan keunikan ID. Ada dua celah:
1. Penerbit dapat menunjuk dirinya sendiri sebagai operator gudang, sehingga satu akun memegang penerbitan sekaligus pemakaian izin.
2. Input tidak valid dapat mengunci ID: `operatorGudang = address(0)` membuat izin Aktif selamanya tanpa pemakai, dan ID atau referensi kosong tercatat sebagai izin.

Perbaikan di `EDeliveryOrder.sol` berupa empat penjagaan sebelum state berubah: `IdIzinKosong`, `ReferensiBarangKosong`, `AlamatOperatorTidakValid`, dan `OperatorSamaDenganPenerbit`. Tes bagian 4 memastikan semuanya ditolak dengan error masing-masing dan `totalIzin()` tetap 0.

**Keterbatasan perbaikan ini.** Penjagaan `OperatorSamaDenganPenerbit` hanya membandingkan alamat. Penerbit tetap dapat membuat alamat kedua yang ia kuasai dan menunjuknya sebagai operator. Pemisahan peran yang sebenarnya bergantung pada proses organisasi (siapa yang memegang kunci), bukan pada kontrak.

### 1.3 Risiko yang diketahui dan belum ditangani

- **Salah alamat operator.** Izin diterbitkan untuk alamat yang salah ketik akan berstatus Aktif selamanya, karena tidak ada fungsi batal atau ganti operator. Penerbit hanya bisa menerbitkan ulang dengan ID baru, sementara ID lama tetap terpakai. Usulan lanjutan: fungsi `batalkanIzin()` (hanya penerbit, hanya saat Aktif) dengan status `Dibatalkan`.
- **Kunci operator hilang atau bocor.** Pemegang kunci dapat menandai izin terpakai; kontrak tidak bisa membedakan pemilik sah dari pencuri kunci.
- **Penerbit tunggal tetap.** Alamat deployer tidak dapat dipindahkan.
- **`ambilSemuaIzin()` melakukan loop tanpa batas.** Aman untuk demo, tetapi mahal bila dipanggil dari kontrak lain dan tidak skalabel untuk ribuan izin.

## 2. Pengukuran gas dan waktu submit-ke-receipt

Jalankan di mesin demo kelompok:

```bash
npm run benchmark
```

Skrip menjalankan **5 ulangan** untuk dua operasi tulis (`terbitkanIzin()` dan `gunakanIzin()`), dengan kontrak baru dan panjang string seragam di tiap ulangan, lalu menulis `docs/hasil-benchmark.md` dan `docs/hasil-benchmark.json` yang berisi data mentah, median, rentang, harga efektif, dan biaya eksekusi.

Ringkasan deterministik (sama di setiap mesin yang memakai kompiler dan konfigurasi ini):

| Operasi | Gas terpakai | Harga efektif | Biaya eksekusi |
| :--- | ---: | ---: | ---: |
| `terbitkanIzin()` | 232.012 | 1 gwei | 0,000232012 ETH |
| `gunakanIzin()` | 52.881 | 1 gwei | 0,000052881 ETH |

`terbitkanIzin()` lebih mahal karena menulis struct ke storage dan menambah daftar kunci, sedangkan `gunakanIzin()` hanya mengubah status dan satu timestamp. Waktu submit-ke-receipt berbeda di tiap mesin; lihat `docs/hasil-benchmark.md`. Ulangan pertama biasanya paling lambat (pemanasan), jadi bacalah rentangnya bersama median.

**Batas hasil (wajib disampaikan saat demo):**
- Pengukuran memakai jaringan Hardhat lokal dengan *automining*: satu transaksi langsung masuk blok, tanpa antrean mempool dan tanpa propagasi P2P.
- **Latensi lokal tidak sama dengan finality jaringan produksi.** Di jaringan publik, waktu konfirmasi bergantung pada block time, kongesti, dan kebijakan finality.
- Lima ulangan cukup untuk menunjukkan kestabilan gas, tetapi terlalu sedikit untuk kesimpulan statistik tentang latensi.

## 3. Rundown demo 8 menit

| Durasi | Segmen | Yang ditunjukkan di layar |
| :--- | :--- | :--- |
| **Menit 0–1** | **Masalah dan desain** | Buka `Desain_Satu_Halaman_E_Delivery_Order.pdf`. Jelaskan risiko izin yang sama dipakai dua kali, dua peran, alur `Belum terbit → Aktif → Digunakan`, dan batas bukti: status Digunakan bukan bukti barang fisik diambil. |
| **Menit 1–4** | **Alur sukses** | Di UI (`http://127.0.0.1:3000`): (1) klik peran **Penerbit**, terbitkan `DO-2026-004` untuk Operator A; tunjukkan kartu hijau berisi tx hash, blok, gas, event `IzinDiterbitkan`, dan status Aktif. (2) Klik peran **Operator gudang A**, periksa `DO-2026-004`, klik **Tandai izin digunakan**; tunjukkan kartu hijau dengan event `IzinDigunakan`, strip status bergeser ke Digunakan, dan riwayat event bertambah. |
| **Menit 4–6** | **Dua penolakan** | (1) **Aktor:** pilih `DO-2026-002` (Aktif, milik Operator A), ganti ke peran **Akun lain**, klik **Tandai izin digunakan**; kartu merah menampilkan `BukanOperatorSah`, "tidak ada receipt", dan status tetap Aktif. (2) **Aturan:** pilih `DO-2026-004` (Digunakan), ganti ke **Operator gudang A**, klik tombol yang sama; kartu merah menampilkan `IzinSudahDigunakan` dan status tetap Digunakan. |
| **Menit 6–8** | **Pengukuran dan keputusan** | Jalankan `npm test` (12 tes lulus, termasuk tes kondisi pengukuran setara). Buka `docs/hasil-benchmark.md`: bacakan gas, median, rentang, dan biaya. Tegaskan batas latensi lokal vs finality. Tutup dengan keputusan: database ber-audit log lebih tepat bila penerbit dan gudang satu organisasi; smart contract relevan bila keduanya organisasi berbeda yang tidak mau saling menjadi administrator. |
