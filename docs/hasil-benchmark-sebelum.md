# Hasil Pengukuran Gas & Waktu Submit-ke-Receipt

- **Jaringan:** `hardhat` (Chain ID: `31337`)
- **Waktu Eksekusi:** 2026-12-16T11:22:58.218Z
- **Kondisi Setara:** Kontrak di-deploy ulang di setiap ulangan dengan panjang `idIzin` dan `referensiBarang` yang seragam (5 ulangan per operasi).

## Ringkasan Statistik

| Operasi Tulis | Gas Median | Rentang Gas (Min–Max) | Waktu Median (ms) | Rentang Waktu (ms) |
| :--- | ---: | ---: | ---: | ---: |
| `terbitkanIzin()` | 231993 | 231993 – 231993 | 1.388 | 1.280 – 3.552 |
| `gunakanIzin()` | 52872 | 52872 – 52872 | 1.234 | 1.015 – 1.539 |

## Data Mentah — `terbitkanIzin()`

| Ulangan | ID Izin | Gas Terpakai | Waktu Submit-ke-Receipt (ms) | Harga Efektif (Wei) | Biaya Eksekusi (ETH) |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 1 | `DO-BMK-2026-001` | 231993 | 3.552 | 1769011068 | 0.000410398184698524 |
| 2 | `DO-BMK-2026-002` | 231993 | 1.472 | 1518157844 | 0.000352201992703092 |
| 3 | `DO-BMK-2026-003` | 231993 | 1.388 | 1349133534 | 0.000312989535953262 |
| 4 | `DO-BMK-2026-004` | 231993 | 1.280 | 1235245352 | 0.000286568274946536 |
| 5 | `DO-BMK-2026-005` | 231993 | 1.349 | 1158507764 | 0.000268765691693652 |

## Data Mentah — `gunakanIzin()`

| Ulangan | ID Izin | Gas Terpakai | Waktu Submit-ke-Receipt (ms) | Harga Efektif (Wei) | Biaya Eksekusi (ETH) |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 1 | `DO-BMK-2026-001` | 52872 | 1.444 | 1673628040 | 0.00008848806173088 |
| 2 | `DO-BMK-2026-002` | 52872 | 1.117 | 1453888985 | 0.00007687001841492 |
| 3 | `DO-BMK-2026-003` | 52872 | 1.539 | 1305829328 | 0.000069041808230016 |
| 4 | `DO-BMK-2026-004` | 52872 | 1.015 | 1206067080 | 0.00006376717865376 |
| 5 | `DO-BMK-2026-005` | 52872 | 1.234 | 1138847514 | 0.000060213145760208 |

## Batas Hasil

> Pengukuran ini dilakukan di node Hardhat lokal dengan *automining* tanpa latensi jaringan P2P, kongesti *mempool*, ataupun waktu konfirmasi blok konsensus. **Latensi lokal tidak sama dengan *finality* di jaringan produksi.**