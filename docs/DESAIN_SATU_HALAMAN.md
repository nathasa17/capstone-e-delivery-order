# Desain Satu Halaman: E-Delivery Order

Capstone Project Blockchain · Perbanas Institute · Topik 2 (Minggu 14–15)

Anggota kelompok: Dramasthi Syahbani Putra Sigit (Ketua, 2313000002), Ferdian Dwi Fitama (2313000004), Nabila Shandy Nathasa (2313000005), Gamaliel Lamindo Manurung (2313000020).

## 1. Masalah dan tujuan

Penerbit izin dan operator gudang adalah dua pihak berbeda yang perlu yakin bahwa satu izin pengambilan tidak dipakai dua kali. Kontrak `EDeliveryOrder.sol` menjadi catatan bersama: aturan sekali pakai dan hak tiap peran ditegakkan di kontrak, bukan hanya di UI.

- **Lingkup:** izin dummy dengan ID unik, referensi barang, dan alamat operator yang ditunjuk.
- **Di luar lingkup:** QR, pembayaran, dan integrasi logistik.

## 2. Alur status

```mermaid
stateDiagram-v2
    [*] --> BelumTerbit
    BelumTerbit --> Aktif: terbitkanIzin() oleh penerbit
    Aktif --> Digunakan: gunakanIzin() oleh operator yang ditunjuk
    Digunakan --> [*]
```

| Transisi | Pemicu | Ditolak bila |
| :--- | :--- | :--- |
| Belum terbit → Aktif | `terbitkanIzin()` oleh penerbit | ID sudah terdaftar, ID atau referensi kosong, operator `0x0`, operator sama dengan penerbit |
| Aktif → Digunakan | `gunakanIzin()` oleh operator yang ditunjuk | pemanggil bukan operator sah, izin belum terbit, izin sudah digunakan |

Digunakan adalah status akhir; tidak ada jalur keluar.

## 3. Aktor, izin, dan alasan penolakan di kontrak

| Aktor | Boleh di kontrak | Ditolak dengan (custom error) |
| :--- | :--- | :--- |
| **Penerbit** (alamat deployer) | `terbitkanIzin(id, referensi, operator)` | `IdIzinSudahTerdaftar`, `IdIzinKosong`, `ReferensiBarangKosong`, `AlamatOperatorTidakValid`, `OperatorSamaDenganPenerbit` |
| **Operator gudang** (ditunjuk per izin) | `gunakanIzin(id)` pada izin Aktif miliknya; membaca status | `BukanOperatorSah`, `IzinBelumTerbit`, `IzinSudahDigunakan` |
| **Akun lain** (termasuk pemeriksa) | Hanya baca: `cekIzin`, `cekStatus`, `ambilSemuaIzin` | `BukanPenerbit` saat menerbitkan; `BukanOperatorSah` saat memakai izin, termasuk bila pemanggilnya penerbit |

## 4. Data on-chain dan off-chain

| On-chain (minimal dan deterministik) | Off-chain (di luar ledger) |
| :--- | :--- |
| ID izin, referensi barang ringkas, alamat penerbit dan operator, status, waktu terbit dan waktu digunakan. Event `IzinDiterbitkan` dan `IzinDigunakan` sebagai jejak audit. | Surat jalan lengkap, harga, identitas sopir, foto dan serah terima fisik, QR, pembayaran, integrasi logistik. |

Data on-chain terbaca semua node, jadi referensi barang tidak boleh memuat data sensitif.

## 5. Asumsi kepercayaan dan batas bukti

**Yang dipercaya**
- Penerbit memasukkan data dan menunjuk operator dengan benar; kontrak tidak bisa memeriksa kebenaran input.
- Operator menjaga private key; pemegang kunci dapat menandai izin.
- Jaringan jujur dan tidak menulis ulang riwayat (di demo: node Hardhat lokal).

**Batas bukti dan keterbatasan yang diketahui**
- Status *Digunakan* **bukan bukti barang fisik sudah diambil**.
- Tidak ada fungsi batal atau ganti operator: salah alamat operator membuat izin Aktif selamanya.
- Larangan penerbit = operator hanya memeriksa alamat, bukan identitas; bisa dilewati dengan alamat kedua.
- Satu penerbit tetap (deployer); waktu berasal dari timestamp blok.

## 6. Perbandingan dengan database ber-audit log

| Aspek | Smart contract | Database + audit log |
| :--- | :--- | :--- |
| **Penegak aturan** | Kode kontrak, dijalankan semua node. Setelah terbit, tidak ada fungsi yang bisa mengubah atau membatalkan izin, bahkan oleh penerbit. | Aplikasi dan administrator server. Aturan dan data bisa diubah pengelola. |
| **Jejak audit** | Event dan riwayat blok sulit diubah dan dapat diverifikasi pihak ketiga. | Bisa dibuat tamper-evident, tetapi pembaca harus percaya pada pengelola. |
| **Biaya dan kecepatan** | Ada gas dan jeda finality di jaringan produksi. Angka ukur lokal ada di `docs/hasil-benchmark.md`. | Murah dan berlatensi milidetik. |
| **Privasi, koreksi, integrasi** | Data terbuka, koreksi sulit, perlu jembatan ke ERP atau WMS. | Akses bisa dibatasi, koreksi mudah, terhubung langsung ke sistem internal. |

**Keputusan.** Bila penerbit dan gudang berada dalam satu organisasi, **database ber-audit log lebih tepat**. Smart contract baru masuk akal bila keduanya organisasi berbeda yang tidak mau saling menjadi administrator dan sama-sama butuh aturan sekali pakai yang bisa diverifikasi tanpa bergantung pada server salah satu pihak.

---
Bukti: tes otomatis di `test/EDeliveryOrder.test.js` (sukses, tolak aktor, tolak aturan, uji ulang perbaikan risiko) · pengukuran di `docs/hasil-benchmark.md` · langkah demo di README.