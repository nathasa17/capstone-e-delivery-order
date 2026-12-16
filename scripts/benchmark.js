const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const JUMLAH_ULANGAN = 5;

function hitungStatistik(nilai) {
  const terurut = [...nilai].sort((a, b) => a - b);
  const tengah = Math.floor(terurut.length / 2);
  const median =
    terurut.length % 2 === 0
      ? (terurut[tengah - 1] + terurut[tengah]) / 2
      : terurut[tengah];
  return {
    min: terurut[0],
    max: terurut[terurut.length - 1],
    median
  };
}

function formatBiaya(gasUsed, gasPrice) {
  if (gasPrice === null || gasPrice === undefined) {
    return { wei: "N/A", eth: "N/A" };
  }
  const totalWei = gasUsed * gasPrice;
  return {
    wei: totalWei.toString(),
    eth: hre.ethers.formatEther(totalWei)
  };
}

async function main() {
  const [penerbit, operator] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log("=== Benchmark Gas & Waktu Submit-ke-Receipt (EDeliveryOrder) ===");
  console.log(`Jaringan        : ${hre.network.name} (chainId: ${network.chainId})`);
  console.log(`Jumlah ulangan  : ${JUMLAH_ULANGAN} per operasi tulis (kondisi setara)\n`);

  const hasilTerbitkan = [];
  const hasilGunakan = [];

  // Gunakan kontrak baru per ulangan dan panjang string identik agar kondisi pengukuran setara
  for (let i = 1; i <= JUMLAH_ULANGAN; i++) {
    const EDeliveryOrder = await hre.ethers.getContractFactory("EDeliveryOrder", penerbit);
    const kontrak = await EDeliveryOrder.deploy();
    await kontrak.waitForDeployment();

    const idIzin = `DO-BMK-2026-00${i}`;
    const referensiBarang = `SINTETIS-Barang Uji Benchmark Lot-0${i}`;

    // Operasi Tulis 1: terbitkanIzin
    const t0Terbit = process.hrtime.bigint();
    const txTerbit = await kontrak
      .connect(penerbit)
      .terbitkanIzin(idIzin, referensiBarang, operator.address);
    const receiptTerbit = await txTerbit.wait();
    const t1Terbit = process.hrtime.bigint();

    const waktuTerbitMs = Number(t1Terbit - t0Terbit) / 1e6;
    const gasTerbit = Number(receiptTerbit.gasUsed);
    const hargaEfektifTerbit =
      receiptTerbit.gasPrice !== undefined && receiptTerbit.gasPrice !== null
        ? receiptTerbit.gasPrice
        : null;
    const biayaTerbit = formatBiaya(receiptTerbit.gasUsed, hargaEfektifTerbit);

    hasilTerbitkan.push({
      ulangan: i,
      idIzin,
      txHash: txTerbit.hash,
      gasUsed: gasTerbit,
      submitToReceiptMs: Number(waktuTerbitMs.toFixed(3)),
      effectiveGasPriceWei: hargaEfektifTerbit !== null ? hargaEfektifTerbit.toString() : "N/A",
      executionCostWei: biayaTerbit.wei,
      executionCostEth: biayaTerbit.eth
    });

    // Operasi Tulis 2: gunakanIzin
    const t0Gunakan = process.hrtime.bigint();
    const txGunakan = await kontrak.connect(operator).gunakanIzin(idIzin);
    const receiptGunakan = await txGunakan.wait();
    const t1Gunakan = process.hrtime.bigint();

    const waktuGunakanMs = Number(t1Gunakan - t0Gunakan) / 1e6;
    const gasGunakan = Number(receiptGunakan.gasUsed);
    const hargaEfektifGunakan =
      receiptGunakan.gasPrice !== undefined && receiptGunakan.gasPrice !== null
        ? receiptGunakan.gasPrice
        : null;
    const biayaGunakan = formatBiaya(receiptGunakan.gasUsed, hargaEfektifGunakan);

    hasilGunakan.push({
      ulangan: i,
      idIzin,
      txHash: txGunakan.hash,
      gasUsed: gasGunakan,
      submitToReceiptMs: Number(waktuGunakanMs.toFixed(3)),
      effectiveGasPriceWei: hargaEfektifGunakan !== null ? hargaEfektifGunakan.toString() : "N/A",
      executionCostWei: biayaGunakan.wei,
      executionCostEth: biayaGunakan.eth
    });
  }

  const statGasTerbit = hitungStatistik(hasilTerbitkan.map((r) => r.gasUsed));
  const statWaktuTerbit = hitungStatistik(hasilTerbitkan.map((r) => r.submitToReceiptMs));
  const statGasGunakan = hitungStatistik(hasilGunakan.map((r) => r.gasUsed));
  const statWaktuGunakan = hitungStatistik(hasilGunakan.map((r) => r.submitToReceiptMs));

  console.log("--- Operasi 1: terbitkanIzin() ---");
  console.table(hasilTerbitkan);
  console.log(
    `Ringkasan terbitkanIzin -> Gas median: ${statGasTerbit.median} (rentang ${statGasTerbit.min}–${statGasTerbit.max}) | Waktu median: ${statWaktuTerbit.median.toFixed(3)} ms (rentang ${statWaktuTerbit.min.toFixed(3)}–${statWaktuTerbit.max.toFixed(3)} ms)\n`
  );

  console.log("--- Operasi 2: gunakanIzin() ---");
  console.table(hasilGunakan);
  console.log(
    `Ringkasan gunakanIzin -> Gas median: ${statGasGunakan.median} (rentang ${statGasGunakan.min}–${statGasGunakan.max}) | Waktu median: ${statWaktuGunakan.median.toFixed(3)} ms (rentang ${statWaktuGunakan.min.toFixed(3)}–${statWaktuGunakan.max.toFixed(3)} ms)\n`
  );

  const ringkasan = {
    meta: {
      network: hre.network.name,
      chainId: Number(network.chainId),
      timestamp: new Date().toISOString(),
      ulanganPerOperasi: JUMLAH_ULANGAN,
      catatanBatasHasil:
        "Pengukuran dilakukan pada jaringan lokal Hardhat (automining, tanpa propagasi P2P dan tanpa antrean mempool). Latensi lokal ini tidak boleh disamakan dengan finality jaringan blockchain produksi."
    },
    terbitkanIzin: {
      raw: hasilTerbitkan,
      gasStats: statGasTerbit,
      latencyMsStats: statWaktuTerbit
    },
    gunakanIzin: {
      raw: hasilGunakan,
      gasStats: statGasGunakan,
      latencyMsStats: statWaktuGunakan
    }
  };

  const docsDir = path.join(__dirname, "..", "docs");
  fs.mkdirSync(docsDir, { recursive: true });
  fs.writeFileSync(
    path.join(docsDir, "hasil-benchmark.json"),
    JSON.stringify(ringkasan, null, 2),
    "utf8"
  );

  const mdLines = [
    "# Hasil Pengukuran Gas & Waktu Submit-ke-Receipt",
    "",
    `- **Jaringan:** \`${hre.network.name}\` (Chain ID: \`${network.chainId}\`)`,
    `- **Waktu Eksekusi:** ${ringkasan.meta.timestamp}`,
    `- **Kondisi Setara:** Kontrak di-deploy ulang di setiap ulangan dengan panjang \`idIzin\` dan \`referensiBarang\` yang seragam (${JUMLAH_ULANGAN} ulangan per operasi).`,
    "",
    "## Ringkasan Statistik",
    "",
    "| Operasi Tulis | Gas Median | Rentang Gas (Min–Max) | Waktu Median (ms) | Rentang Waktu (ms) |",
    "| :--- | ---: | ---: | ---: | ---: |",
    `| \`terbitkanIzin()\` | ${statGasTerbit.median} | ${statGasTerbit.min} – ${statGasTerbit.max} | ${statWaktuTerbit.median.toFixed(3)} | ${statWaktuTerbit.min.toFixed(3)} – ${statWaktuTerbit.max.toFixed(3)} |`,
    `| \`gunakanIzin()\` | ${statGasGunakan.median} | ${statGasGunakan.min} – ${statGasGunakan.max} | ${statWaktuGunakan.median.toFixed(3)} | ${statWaktuGunakan.min.toFixed(3)} – ${statWaktuGunakan.max.toFixed(3)} |`,
    "",
    "## Data Mentah — `terbitkanIzin()`",
    "",
    "| Ulangan | ID Izin | Gas Terpakai | Waktu Submit-ke-Receipt (ms) | Harga Efektif (Wei) | Biaya Eksekusi (ETH) |",
    "| ---: | :--- | ---: | ---: | ---: | ---: |",
    ...hasilTerbitkan.map(
      (r) =>
        `| ${r.ulangan} | \`${r.idIzin}\` | ${r.gasUsed} | ${r.submitToReceiptMs.toFixed(3)} | ${r.effectiveGasPriceWei} | ${r.executionCostEth} |`
    ),
    "",
    "## Data Mentah — `gunakanIzin()`",
    "",
    "| Ulangan | ID Izin | Gas Terpakai | Waktu Submit-ke-Receipt (ms) | Harga Efektif (Wei) | Biaya Eksekusi (ETH) |",
    "| ---: | :--- | ---: | ---: | ---: | ---: |",
    ...hasilGunakan.map(
      (r) =>
        `| ${r.ulangan} | \`${r.idIzin}\` | ${r.gasUsed} | ${r.submitToReceiptMs.toFixed(3)} | ${r.effectiveGasPriceWei} | ${r.executionCostEth} |`
    ),
    "",
    "## Batas Hasil",
    "",
    "> Pengukuran ini dilakukan di node Hardhat lokal dengan *automining* tanpa latensi jaringan P2P, kongesti *mempool*, ataupun waktu konfirmasi blok konsensus. **Latensi lokal tidak sama dengan *finality* di jaringan produksi.**"
  ];

  fs.writeFileSync(path.join(docsDir, "hasil-benchmark.md"), mdLines.join("\n"), "utf8");
  console.log("Laporan benchmark tersimpan di docs/hasil-benchmark.json dan docs/hasil-benchmark.md");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
