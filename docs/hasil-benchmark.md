# Hasil Pengukuran Gas & Waktu Submit-ke-Receipt

- **Jaringan:** `hardhat` (Chain ID: `31337`)
- **Waktu Eksekusi:** 2026-12-16T12:31:46.366Z
- **Kondisi Setara:** Kontrak di-deploy ulang di setiap ulangan dengan panjang `idIzin` dan `referensiBarang` yang seragam (5 ulangan per operasi).

## Ringkasan Statistik

| Operasi Tulis | Gas Median | Rentang Gas (Min–Max) | Waktu Median (ms) | Rentang Waktu (ms) |
| :--- | ---: | ---: | ---: | ---: |
| `terbitkanIzin()` | 232012 | 232012 – 232012 | 2.888 | 2.170 – 5.693 |
| `gunakanIzin()` | 52881 | 52881 – 52881 | 2.441 | 2.021 – 3.039 |

## Data Mentah — `terbitkanIzin()`

| Ulangan | ID Izin | Gas Terpakai | Waktu Submit-ke-Receipt (ms) | Harga Efektif (Wei) | Biaya Eksekusi (ETH) |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 1 | `DO-BMK-2026-001` | 232012 | 5.693 | 1000000000 | 0.000232012 |
| 2 | `DO-BMK-2026-002` | 232012 | 2.170 | 1000000000 | 0.000232012 |
| 3 | `DO-BMK-2026-003` | 232012 | 2.648 | 1000000000 | 0.000232012 |
| 4 | `DO-BMK-2026-004` | 232012 | 2.888 | 1000000000 | 0.000232012 |
| 5 | `DO-BMK-2026-005` | 232012 | 4.058 | 1000000000 | 0.000232012 |

## Data Mentah — `gunakanIzin()`

| Ulangan | ID Izin | Gas Terpakai | Waktu Submit-ke-Receipt (ms) | Harga Efektif (Wei) | Biaya Eksekusi (ETH) |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 1 | `DO-BMK-2026-001` | 52881 | 3.039 | 1000000000 | 0.000052881 |
| 2 | `DO-BMK-2026-002` | 52881 | 2.021 | 1000000000 | 0.000052881 |
| 3 | `DO-BMK-2026-003` | 52881 | 2.135 | 1000000000 | 0.000052881 |
| 4 | `DO-BMK-2026-004` | 52881 | 2.441 | 1000000000 | 0.000052881 |
| 5 | `DO-BMK-2026-005` | 52881 | 2.559 | 1000000000 | 0.000052881 |

## Batas Hasil

> Pengukuran ini dilakukan di node Hardhat lokal dengan *automining* tanpa latensi jaringan P2P, kongesti *mempool*, ataupun waktu konfirmasi blok konsensus. **Latensi lokal tidak sama dengan *finality* di jaringan produksi.**