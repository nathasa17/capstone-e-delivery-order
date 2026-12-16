const STATUS = ["Belum terbit", "Aktif", "Digunakan"];
const ROLE = { penerbit: ["Penerbit", "Boleh menerbitkan izin"], operatorA: ["Operator gudang A", "Boleh memakai izin miliknya"], operatorB: ["Operator gudang B", "Boleh memakai izin miliknya"], akunLain: ["Akun lain", "Tidak punya hak tulis"] };
const $ = (id) => document.getElementById(id);
const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "-");
const fmt = (t) => (Number(t) ? new Date(Number(t) * 1000).toLocaleString("id-ID") : "-");
const same = (a, b) => a && b && a.toLowerCase() === b.toLowerCase();
let cfg, provider, signer, k, me, current = null, penerbitAddr = "";

function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }

function addLog(ok, title, pairs) {
  const box = $("log");
  if (box.querySelector(".empty")) box.innerHTML = "";
  const d = el("div", "entry " + (ok ? "ok" : "no"));
  d.appendChild(el("h3", "", title));
  pairs.forEach(([key, val]) => { const r = el("div"); r.appendChild(el("span", "k", key)); r.appendChild(el("code", "", val)); d.appendChild(r); });
  box.prepend(d);
}

function readError(err) {
  const data = err?.data || err?.info?.error?.data || err?.error?.data;
  if (k && typeof data === "string") {
    try { const p = k.interface.parseError(data); if (p) return { name: p.name, args: p.args.map((x) => (String(x).startsWith("0x") ? short(String(x)) : String(x))).join(", ") }; } catch (_) {}
  }
  return { name: err?.shortMessage || err?.reason || err?.message || "Gagal", args: "" };
}

async function loadConfig() {
  const res = await fetch("./contract-config.json?t=" + Date.now());
  if (!res.ok) throw new Error("contract-config.json belum ada. Jalankan npm run deploy:local dulu.");
  cfg = await res.json();
  $("caddr").textContent = cfg.contractAddress;
  $("inOp").value = cfg.accounts.operatorA.address;
  const box = $("roles"); box.innerHTML = "";
  Object.entries(cfg.accounts).forEach(([key, acc]) => {
    const b = el("button", "role"); b.type = "button"; b.dataset.i = acc.index;
    b.appendChild(el("b", "", ROLE[key][0])); b.appendChild(el("span", "", ROLE[key][1] + " · " + short(acc.address)));
    b.addEventListener("click", () => connect(acc.index));
    box.appendChild(b);
  });
}

async function connect(idx = 0) {
  try {
    const metamask = $("mode").value === "metamask";
    $("roles").style.display = metamask ? "none" : "grid";
    if (metamask) {
      if (!window.ethereum) throw new Error("MetaMask tidak terdeteksi.");
      provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      signer = await provider.getSigner();
    } else {
      provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
      signer = await provider.getSigner(idx);
    }
    me = await signer.getAddress();
    k = new ethers.Contract(cfg.contractAddress, cfg.abi, signer);
    penerbitAddr = await k.penerbitUtama();
    document.querySelectorAll(".role").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.i) === Number(idx))));
    $("addr").textContent = me;
    $("badge").textContent = "Terhubung · chain " + cfg.chainId; $("badge").className = "pill ok";
    await refresh();
  } catch (err) {
    $("badge").textContent = "Gagal terhubung"; $("badge").className = "pill err";
    addLog(false, "Koneksi gagal", [["Alasan", readError(err).name]]);
  }
}

function showSteps(s) {
  document.querySelectorAll("#steps li").forEach((li) => {
    const n = Number(li.dataset.s);
    li.className = n === s ? "now" : n < s ? "done" : "";
  });
}

async function inspect(id) {
  if (!k || !id) return;
  current = id;
  const z = await k.cekIzin(id);
  const s = Number(z.status);
  showSteps(s);
  $("dRef").textContent = s ? z.referensiBarang : "-";
  $("dOp").textContent = s ? z.operatorGudang : "-";
  $("dT1").textContent = fmt(z.waktuTerbit);
  $("dT2").textContent = fmt(z.waktuDigunakan);
  $("warnPakai").textContent = !s ? "Izin ini belum terbit. Kontrak akan menolak." : !same(z.operatorGudang, me) ? "Akun aktif bukan operator sah izin ini. Kontrak akan menolak." : s === 2 ? "Izin sudah digunakan. Kontrak akan menolak pemakaian kedua." : "";
  document.querySelectorAll("#rows tr[data-id]").forEach((tr) => tr.classList.toggle("sel", tr.dataset.id === id));
  return s;
}

async function loadEvents() {
  try {
    const [a, b] = await Promise.all([k.queryFilter(k.filters.IzinDiterbitkan()), k.queryFilter(k.filters.IzinDigunakan())]);
    const all = [...a, ...b].sort((x, y) => y.blockNumber - x.blockNumber || y.index - x.index).slice(0, 10);
    const ul = $("events"); ul.innerHTML = "";
    if (!all.length) { ul.appendChild(el("li", "empty", "Belum ada event.")); return; }
    all.forEach((e) => {
      const li = el("li", "", e.fragment.name + " · " + e.args.idIzin);
      li.appendChild(el("small", "", "blok " + e.blockNumber + " · " + short(e.transactionHash)));
      ul.appendChild(li);
    });
  } catch (_) {}
}

async function refresh() {
  const list = await k.ambilSemuaIzin();
  const isPub = same(me, penerbitAddr);
  $("warnTerbit").textContent = isPub ? "" : "Akun aktif bukan penerbit. Kontrak akan menolak penerbitan.";
  $("stTotal").textContent = list.length;
  $("stAktif").textContent = list.filter((z) => Number(z.status) === 1).length;
  $("stPakai").textContent = list.filter((z) => Number(z.status) === 2).length;
  const tb = $("rows"); tb.innerHTML = "";
  if (!list.length) tb.innerHTML = '<tr><td colspan="4" class="empty">Belum ada izin. Terbitkan izin pertama dari akun penerbit.</td></tr>';
  list.forEach((z) => {
    const tr = el("tr"); tr.dataset.id = z.idIzin;
    tr.appendChild(el("td", "", z.idIzin)); tr.appendChild(el("td", "", z.referensiBarang));
    const td = el("td"); td.appendChild(el("code", "", short(z.operatorGudang))); tr.appendChild(td);
    const st = el("td"); st.appendChild(el("span", "badge s" + Number(z.status), STATUS[Number(z.status)])); tr.appendChild(st);
    tr.addEventListener("click", () => { $("inCek").value = z.idIzin; inspect(z.idIzin); });
    tb.appendChild(tr);
  });
  await loadEvents();
  if (current) await inspect(current);
}

async function send(name, call, id, eventName) {
  let before = "-";
  try { before = STATUS[Number(await k.cekStatus(id))]; } catch (_) {}
  try {
    const tx = await call();
    const rc = await tx.wait();
    const after = STATUS[Number(await k.cekStatus(id))];
    addLog(true, "Berhasil: " + name + "(" + id + ")", [["Tx hash", tx.hash], ["Blok", String(rc.blockNumber)], ["Gas terpakai", rc.gasUsed.toString()], ["Event", eventName], ["Status", before + " → " + after]]);
  } catch (err) {
    const r = readError(err);
    let after = "-"; try { after = STATUS[Number(await k.cekStatus(id))]; } catch (_) {}
    addLog(false, "Ditolak: " + name + "(" + id + ")", [["Alasan", r.name + (r.args ? " (" + r.args + ")" : "")], ["Receipt", "tidak ada, ditolak sebelum broadcast"], ["Status", after + " (tidak berubah)"]]);
  }
  await refresh();
}

async function init() {
  try {
    await loadConfig();
    $("mode").addEventListener("change", () => connect(0));
    $("fillA").addEventListener("click", () => ($("inOp").value = cfg.accounts.operatorA.address));
    $("fillB").addEventListener("click", () => ($("inOp").value = cfg.accounts.operatorB.address));
    $("btnCek").addEventListener("click", () => inspect($("inCek").value.trim()));
    $("btnPakai").addEventListener("click", async () => {
      const id = $("inCek").value.trim();
      if (!id) return addLog(false, "ID izin kosong", [["Saran", "Isi ID izin atau klik baris di daftar"]]);
      current = id;
      await send("gunakanIzin", () => k.gunakanIzin(id), id, "IzinDigunakan");
    });
    $("formTerbit").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("inId").value.trim();
      await send("terbitkanIzin", () => k.terbitkanIzin(id, $("inRef").value.trim(), $("inOp").value.trim()), id, "IzinDiterbitkan");
      $("inCek").value = id; current = id; await inspect(id);
    });
    await connect(0);
  } catch (err) {
    $("badge").textContent = "Belum siap"; $("badge").className = "pill err";
    addLog(false, "Konfigurasi belum siap", [["Alasan", err.message]]);
  }
}
window.addEventListener("DOMContentLoaded", init);
