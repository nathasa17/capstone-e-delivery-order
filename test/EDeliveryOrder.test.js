const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("EDeliveryOrder — Suite Pengujian Otomatis", function () {
  const STATUS_BELUM_TERBIT = 0n;
  const STATUS_AKTIF = 1n;
  const STATUS_DIGUNAKAN = 2n;

  async function deployFixture() {
    const [penerbit, operatorSah, akunLain, operatorLain] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("EDeliveryOrder", penerbit);
    const kontrak = await Factory.deploy();
    await kontrak.waitForDeployment();
    return { kontrak, penerbit, operatorSah, akunLain, operatorLain };
  }

  // Menghitung jumlah event yang pernah dipancarkan kontrak.
  // Dipakai untuk membuktikan bahwa transaksi yang ditolak tidak memancarkan event apa pun.
  async function jumlahEvent(kontrak, namaEvent) {
    const logs = await kontrak.queryFilter(kontrak.filters[namaEvent]());
    return logs.length;
  }

  function cariEvent(kontrak, receipt, nama) {
    return receipt.logs
      .map((log) => {
        try {
          return kontrak.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((parsed) => parsed && parsed.name === nama);
  }

  // ---------------------------------------------------------------------------
  // 1. UJI SUKSES: BelumTerbit -> Aktif -> Digunakan
  //    Menunjukkan hash, receipt, event, dan state akhir
  // ---------------------------------------------------------------------------
  describe("1. Alur Sukses (BelumTerbit -> Aktif -> Digunakan)", function () {
    it("Penerbit menerbitkan izin dan operator sah menandainya digunakan (verifikasi hash, receipt, event, state)", async function () {
      const { kontrak, penerbit, operatorSah } = await deployFixture();
      const idIzin = "DO-2026-001";
      const refBarang = "SINTETIS-Karton Komponen Elektronik (40 Box)";

      expect(await kontrak.cekStatus(idIzin)).to.equal(STATUS_BELUM_TERBIT);

      // Langkah A: Penerbit menerbitkan izin
      const txTerbit = await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, refBarang, operatorSah.address);
      const receiptTerbit = await txTerbit.wait();

      expect(txTerbit.hash).to.match(/^0x[a-fA-F0-9]{64}$/);
      expect(receiptTerbit.status).to.equal(1);

      const eventTerbit = cariEvent(kontrak, receiptTerbit, "IzinDiterbitkan");
      expect(eventTerbit).to.not.be.undefined;
      expect(eventTerbit.args.idIzin).to.equal(idIzin);
      expect(eventTerbit.args.operatorGudang).to.equal(operatorSah.address);

      const stateAktif = await kontrak.cekIzin(idIzin);
      expect(stateAktif.status).to.equal(STATUS_AKTIF);
      expect(stateAktif.penerbit).to.equal(penerbit.address);
      expect(stateAktif.operatorGudang).to.equal(operatorSah.address);
      expect(stateAktif.waktuDigunakan).to.equal(0n);

      // Langkah B: Operator sah menggunakan izin aktif
      const txGunakan = await kontrak.connect(operatorSah).gunakanIzin(idIzin);
      const receiptGunakan = await txGunakan.wait();

      expect(txGunakan.hash).to.match(/^0x[a-fA-F0-9]{64}$/);
      expect(receiptGunakan.status).to.equal(1);

      const eventGunakan = cariEvent(kontrak, receiptGunakan, "IzinDigunakan");
      expect(eventGunakan).to.not.be.undefined;
      expect(eventGunakan.args.idIzin).to.equal(idIzin);
      expect(eventGunakan.args.operatorGudang).to.equal(operatorSah.address);

      const stateAkhir = await kontrak.cekIzin(idIzin);
      expect(stateAkhir.status).to.equal(STATUS_DIGUNAKAN);
      expect(stateAkhir.waktuDigunakan).to.be.greaterThan(0n);

      console.log("    [Bukti Aksi Sukses - terbitkanIzin]");
      console.log("      txHash   :", txTerbit.hash);
      console.log("      block    :", receiptTerbit.blockNumber);
      console.log("      gasUsed  :", receiptTerbit.gasUsed.toString());
      console.log("      event    :", eventTerbit.name);
      console.log("    [Bukti Aksi Sukses - gunakanIzin]");
      console.log("      txHash   :", txGunakan.hash);
      console.log("      block    :", receiptGunakan.blockNumber);
      console.log("      gasUsed  :", receiptGunakan.gasUsed.toString());
      console.log("      event    :", eventGunakan.name);
      console.log("      state    : Digunakan (2)");
    });
  });

  // ---------------------------------------------------------------------------
  // 2. UJI PENOLAKAN KARENA AKTOR
  //    Prasyarat bisnis valid, akun tidak berwenang ditolak, alasan penolakan
  //    terverifikasi, state tetap, dan tidak ada event yang dipancarkan.
  // ---------------------------------------------------------------------------
  describe("2. Penolakan karena Aktor (Prasyarat Bisnis Valid)", function () {
    it("Menolak akun lain yang mencoba memakai izin saat izin masih Aktif dan state tetap Aktif", async function () {
      const { kontrak, penerbit, operatorSah, akunLain } = await deployFixture();
      const idIzin = "DO-2026-002";

      await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, "SINTETIS-Suku Cadang Pompa", operatorSah.address);
      expect(await kontrak.cekStatus(idIzin)).to.equal(STATUS_AKTIF);

      await expect(kontrak.connect(akunLain).gunakanIzin(idIzin))
        .to.be.revertedWithCustomError(kontrak, "BukanOperatorSah")
        .withArgs(akunLain.address, operatorSah.address);

      const izin = await kontrak.cekIzin(idIzin);
      expect(izin.status).to.equal(STATUS_AKTIF);
      expect(izin.waktuDigunakan).to.equal(0n);
      expect(await jumlahEvent(kontrak, "IzinDigunakan")).to.equal(0);
    });

    it("Menolak penerbit yang mencoba memakai izin milik operator sah", async function () {
      const { kontrak, penerbit, operatorSah } = await deployFixture();
      const idIzin = "DO-2026-002B";

      await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, "SINTETIS-Suku Cadang Pompa", operatorSah.address);

      await expect(kontrak.connect(penerbit).gunakanIzin(idIzin))
        .to.be.revertedWithCustomError(kontrak, "BukanOperatorSah")
        .withArgs(penerbit.address, operatorSah.address);

      expect(await kontrak.cekStatus(idIzin)).to.equal(STATUS_AKTIF);
      expect(await jumlahEvent(kontrak, "IzinDigunakan")).to.equal(0);
    });

    it("Menolak operator gudang lain memakai izin yang ditunjukkan untuk operator berbeda", async function () {
      const { kontrak, penerbit, operatorSah, operatorLain } = await deployFixture();
      const idIzin = "DO-2026-002C";

      // Prasyarat valid: izin Aktif milik operatorSah (operator A).
      await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, "SINTETIS-Lot Milik Operator A", operatorSah.address);

      // operatorLain (operator B) adalah operator gudang, tetapi bukan yang ditunjuk untuk izin ini.
      await expect(kontrak.connect(operatorLain).gunakanIzin(idIzin))
        .to.be.revertedWithCustomError(kontrak, "BukanOperatorSah")
        .withArgs(operatorLain.address, operatorSah.address);

      const izin = await kontrak.cekIzin(idIzin);
      expect(izin.status).to.equal(STATUS_AKTIF);
      expect(izin.operatorGudang).to.equal(operatorSah.address);
      expect(await jumlahEvent(kontrak, "IzinDigunakan")).to.equal(0);
    });

    it("Menolak akun bukan penerbit yang mencoba menerbitkan izin", async function () {
      const { kontrak, penerbit, operatorSah, akunLain } = await deployFixture();

      await expect(
        kontrak
          .connect(akunLain)
          .terbitkanIzin("DO-ILEGAL-01", "SINTETIS-Barang", operatorSah.address)
      )
        .to.be.revertedWithCustomError(kontrak, "BukanPenerbit")
        .withArgs(akunLain.address, penerbit.address);

      expect(await kontrak.cekStatus("DO-ILEGAL-01")).to.equal(STATUS_BELUM_TERBIT);
      expect(await kontrak.totalIzin()).to.equal(0n);
      expect(await jumlahEvent(kontrak, "IzinDiterbitkan")).to.equal(0);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. UJI PENOLAKAN KARENA ATURAN
  //    Menggunakan aktor berwenang, memeriksa alasan penolakan, state tetap,
  //    dan jumlah event tidak bertambah.
  // ---------------------------------------------------------------------------
  describe("3. Penolakan karena Aturan (Aktor Berwenang)", function () {
    it("Menolak operator sah memakai izin yang sama untuk kedua kalinya dan state tetap Digunakan", async function () {
      const { kontrak, penerbit, operatorSah } = await deployFixture();
      const idIzin = "DO-2026-003";

      await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, "SINTETIS-Bahan Baku Kemasan", operatorSah.address);
      await kontrak.connect(operatorSah).gunakanIzin(idIzin);

      const izinSebelum = await kontrak.cekIzin(idIzin);
      expect(izinSebelum.status).to.equal(STATUS_DIGUNAKAN);
      expect(await jumlahEvent(kontrak, "IzinDigunakan")).to.equal(1);

      await expect(kontrak.connect(operatorSah).gunakanIzin(idIzin))
        .to.be.revertedWithCustomError(kontrak, "IzinSudahDigunakan")
        .withArgs(idIzin);

      const izinSesudah = await kontrak.cekIzin(idIzin);
      expect(izinSesudah.status).to.equal(STATUS_DIGUNAKAN);
      expect(izinSesudah.waktuDigunakan).to.equal(izinSebelum.waktuDigunakan);
      // Tidak ada event kedua: penolakan tidak meninggalkan jejak transaksi.
      expect(await jumlahEvent(kontrak, "IzinDigunakan")).to.equal(1);
    });

    it("Menolak penerbit menerbitkan ulang ID izin yang sudah terdaftar", async function () {
      const { kontrak, penerbit, operatorSah, operatorLain } = await deployFixture();
      const idIzin = "DO-2026-DUP";

      await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, "SINTETIS-Lot Awal", operatorSah.address);

      await expect(
        kontrak
          .connect(penerbit)
          .terbitkanIzin(idIzin, "SINTETIS-Lot Duplikat", operatorLain.address)
      )
        .to.be.revertedWithCustomError(kontrak, "IdIzinSudahTerdaftar")
        .withArgs(idIzin);

      const izin = await kontrak.cekIzin(idIzin);
      expect(izin.referensiBarang).to.equal("SINTETIS-Lot Awal");
      expect(izin.operatorGudang).to.equal(operatorSah.address);
      expect(await kontrak.totalIzin()).to.equal(1n);
      expect(await jumlahEvent(kontrak, "IzinDiterbitkan")).to.equal(1);
    });

    it("Menolak penerbitan ulang ID yang sudah Digunakan (ID tidak bisa dihidupkan kembali)", async function () {
      const { kontrak, penerbit, operatorSah } = await deployFixture();
      const idIzin = "DO-2026-REUSE";

      await kontrak
        .connect(penerbit)
        .terbitkanIzin(idIzin, "SINTETIS-Lot Pertama", operatorSah.address);
      await kontrak.connect(operatorSah).gunakanIzin(idIzin);

      await expect(
        kontrak.connect(penerbit).terbitkanIzin(idIzin, "SINTETIS-Lot Pengganti", operatorSah.address)
      )
        .to.be.revertedWithCustomError(kontrak, "IdIzinSudahTerdaftar")
        .withArgs(idIzin);

      expect(await kontrak.cekStatus(idIzin)).to.equal(STATUS_DIGUNAKAN);
    });

    it("Menolak pemakaian izin yang belum pernah diterbitkan", async function () {
      const { kontrak, operatorSah } = await deployFixture();

      await expect(kontrak.connect(operatorSah).gunakanIzin("DO-TIDAK-ADA"))
        .to.be.revertedWithCustomError(kontrak, "IzinBelumTerbit")
        .withArgs("DO-TIDAK-ADA");

      expect(await kontrak.cekStatus("DO-TIDAK-ADA")).to.equal(STATUS_BELUM_TERBIT);
      expect(await jumlahEvent(kontrak, "IzinDigunakan")).to.equal(0);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. EVALUASI PERBAIKAN RISIKO KONTRAK
  //    Mitigasi separation of duties dan validasi input.
  // ---------------------------------------------------------------------------
  describe("4. Evaluasi Perbaikan Risiko (Separation of Duties & Input Invalid)", function () {
    it("Menolak penerbit menunjuk dirinya sendiri sebagai operator gudang (separation of duties)", async function () {
      const { kontrak, penerbit } = await deployFixture();

      await expect(
        kontrak
          .connect(penerbit)
          .terbitkanIzin("DO-SELF-01", "SINTETIS-Barang Self", penerbit.address)
      ).to.be.revertedWithCustomError(kontrak, "OperatorSamaDenganPenerbit");

      expect(await kontrak.totalIzin()).to.equal(0n);
    });

    it("Menolak alamat operator 0x0, ID kosong, dan referensi barang kosong", async function () {
      const { kontrak, penerbit, operatorSah } = await deployFixture();

      await expect(
        kontrak
          .connect(penerbit)
          .terbitkanIzin("DO-ZERO-01", "SINTETIS-Barang", ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(kontrak, "AlamatOperatorTidakValid");

      await expect(
        kontrak.connect(penerbit).terbitkanIzin("", "SINTETIS-Barang", operatorSah.address)
      ).to.be.revertedWithCustomError(kontrak, "IdIzinKosong");

      await expect(
        kontrak.connect(penerbit).terbitkanIzin("DO-KOSONG-01", "", operatorSah.address)
      ).to.be.revertedWithCustomError(kontrak, "ReferensiBarangKosong");

      expect(await kontrak.totalIzin()).to.equal(0n);
    });
  });

  // ---------------------------------------------------------------------------
  // 5. EVALUASI KEKURANGAN PENGUJIAN: KONDISI PENGUKURAN SETARA
  //    Temuan: pada konfigurasi awal, base fee jaringan Hardhat turun di setiap blok,
  //    sehingga harga efektif gas berbeda antar-ulangan walau gas terpakai sama.
  //    Itu membuat biaya eksekusi (gas x harga efektif) tidak bisa dibandingkan.
  //    Tes ini gagal pada konfigurasi lama dan lulus setelah
  //    `initialBaseFeePerGas: 0` ditambahkan di hardhat.config.js.
  // ---------------------------------------------------------------------------
  describe("5. Evaluasi Pengujian: Kondisi Pengukuran Setara", function () {
    it("Harga efektif gas dan gas terpakai identik pada ulangan operasi yang setara", async function () {
      const harga = [];
      const gas = [];

      // Kontrak baru di setiap ulangan (sama seperti scripts/benchmark.js): penerbitan pertama
      // pada kontrak yang sama lebih mahal karena menulis panjang array daftar izin dari 0 ke 1.
      for (let i = 1; i <= 5; i++) {
        const { kontrak, penerbit, operatorSah } = await deployFixture();
        const tx = await kontrak
          .connect(penerbit)
          .terbitkanIzin(`DO-EQ-00${i}`, `SINTETIS-Lot Uji Setara 0${i}`, operatorSah.address);
        const receipt = await tx.wait();
        harga.push(receipt.gasPrice.toString());
        gas.push(receipt.gasUsed.toString());
      }

      console.log("    gas terpakai       :", gas.join(", "));
      console.log("    harga efektif (wei):", harga.join(", "));
      expect(new Set(gas).size, "gas terpakai harus sama").to.equal(1);
      expect(new Set(harga).size, "harga efektif harus sama").to.equal(1);
    });
  });
});