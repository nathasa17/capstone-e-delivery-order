const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [penerbit, operatorA, operatorB, akunLain] = await hre.ethers.getSigners();
  console.log("=== Deploy EDeliveryOrder (Data & Akun Sintetis) ===");
  console.log("Penerbit Utama :", penerbit.address);
  console.log("Operator A     :", operatorA.address);
  console.log("Operator B     :", operatorB.address);
  console.log("Akun Lain      :", akunLain.address);

  const EDeliveryOrder = await hre.ethers.getContractFactory("EDeliveryOrder", penerbit);
  const kontrak = await EDeliveryOrder.deploy();
  await kontrak.waitForDeployment();

  const alamatKontrak = await kontrak.getAddress();
  console.log("\nKontrak berhasil dideploy di:", alamatKontrak);

  // Seed data dummy sintetis dari data/dummy-orders.json
  const dummyPath = path.join(__dirname, "..", "data", "dummy-orders.json");
  const dummyOrders = JSON.parse(fs.readFileSync(dummyPath, "utf8"));
  const signers = [penerbit, operatorA, operatorB, akunLain];

  console.log("\nMenerbitkan data dummy awal...");
  for (const item of dummyOrders) {
    const operator = signers[item.operatorIndex];
    const tx = await kontrak.connect(penerbit).terbitkanIzin(
      item.idIzin,
      item.referensiBarang,
      operator.address
    );
    const receipt = await tx.wait();
    console.log(
      `- ${item.idIzin} -> Operator ${operator.address} | tx: ${tx.hash} | gas: ${receipt.gasUsed.toString()}`
    );
  }

  // Simpan ABI + alamat kontrak + daftar akun sintetis untuk UI frontend
  const artifact = await hre.artifacts.readArtifact("EDeliveryOrder");
  const frontendConfig = {
    contractAddress: alamatKontrak,
    chainId: Number((await hre.ethers.provider.getNetwork()).chainId),
    rpcUrl: "http://127.0.0.1:8545",
    accounts: {
      penerbit: { label: "Penerbit (Account #0)", address: penerbit.address, index: 0 },
      operatorA: { label: "Operator Gudang A (Account #1)", address: operatorA.address, index: 1 },
      operatorB: { label: "Operator Gudang B (Account #2)", address: operatorB.address, index: 2 },
      akunLain: { label: "Akun Lain / Tidak Berwenang (Account #3)", address: akunLain.address, index: 3 }
    },
    abi: artifact.abi
  };

  const outPath = path.join(__dirname, "..", "frontend", "contract-config.json");
  fs.writeFileSync(outPath, JSON.stringify(frontendConfig, null, 2), "utf8");
  console.log("\nKonfigurasi UI tersimpan di:", outPath);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
