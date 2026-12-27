"use strict";
// Excel（.xlsx）を端末内で読み取り、バス会社のデータに変換する。外部には送信しない。

// ---------- .xlsx（zip＋XML）の読み取り ----------
function unzip(buf) {
  const d = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return null;
  const dir = {};
  for (let i = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true); i--;) {
    const nl = d.getUint16(p + 28, true);
    dir[dec.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: d.getUint16(p + 10, true), size: d.getUint32(p + 20, true), at: d.getUint32(p + 42, true) };
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  // 中のファイルを読み出す流れ（なければ null）
  return name => {
    const f = dir[name] || dir[Object.keys(dir).find(k => k.endsWith("/" + name))];
    if (!f) return null;
    const s = f.at + 30 + d.getUint16(f.at + 26, true) + d.getUint16(f.at + 28, true);
    const raw = new Blob([u8.subarray(s, s + f.size)]).stream();
    return f.m ? raw.pipeThrough(new DecompressionStream("deflate-raw")) : raw;
  };
}
async function readXlsx(buf) {
  if (buf.byteLength > 4 && new DataView(buf).getUint32(0) === 0xD0CF11E0) throw new Error("古い形式（.xls）か、パスワード付きのファイルです。Excelで「.xlsx」形式・パスワードなしで保存し直してください。");
  const open = unzip(buf);
  if (!open) throw new Error("Excelファイル（.xlsx）として読み取れませんでした。");
  const xml = async name => {
    const f = open(name);
    return f && new DOMParser().parseFromString(await new Response(f).text(), "application/xml");
  };
  const all = (n, t) => [...n.getElementsByTagNameNS("*", t)];
  // ふりがな（rPh）は除いて文字だけ取り出す
  const str = n => all(n, "t").filter(t => t.parentNode.localName !== "rPh").map(t => t.textContent).join("");
  const wb = await xml("xl/workbook.xml"), rels = await xml("xl/_rels/workbook.xml.rels"), ss = await xml("xl/sharedStrings.xml");
  if (!wb || !rels) throw new Error("Excelファイル（.xlsx）として読み取れませんでした。");
  const shared = ss ? all(ss, "si").map(str) : [];
  const target = Object.fromEntries(all(rels, "Relationship").map(r => [r.getAttribute("Id"), r.getAttribute("Target")]));
  const book = [];
  for (const s of all(wb, "sheet")) {
    const t = target[[...s.attributes].find(a => a.localName === "id" && a.prefix)?.value];
    const doc = t && await xml(t.startsWith("/") ? t.slice(1) : "xl/" + t);
    if (!doc) continue;
    const rows = [];
    for (const c of all(doc, "c")) {
      const [, col, row] = /^([A-Z]+)(\d+)$/.exec(c.getAttribute("r") || "") || [];
      if (!col) continue;
      const v = all(c, "v")[0]?.textContent ?? "", type = c.getAttribute("t");
      const val = type === "s" ? shared[+v] : type === "inlineStr" ? str(c) : v;
      if (val) (rows[row - 1] ??= [])[[...col].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1] = val;
    }
    book.push({ name: s.getAttribute("name").trim(), rows });
  }
  return book;
}

// ---------- 表 → バス会社のデータ ----------
const clean = v => String(v ?? "").replace(/\s+/g, " ").trim();
const key = v => clean(v).normalize("NFKC").replace(/\s/g, "");

function parseBook(book) {
  const errors = [], warns = [];
  const find = n => book.find(s => key(s.name) === n);
  // 見出し行を探し、列名で値を取り出す（列の順番は自由）
  const table = (name, cols, required) => {
    const s = find(name);
    if (!s) { if (required) errors.push(`「${name}」シートがありません。`); return []; }
    const h = s.rows.findIndex(r => r && r.some(c => cols[0].includes(key(c))));
    if (h < 0) { errors.push(`「${name}」シートに「${cols[0][0]}」の見出しがありません。`); return []; }
    const at = cols.map(a => s.rows[h].findIndex(c => a.includes(key(c))));
    return s.rows.flatMap((r, i) => i > h && r?.some(c => clean(c)) ? [{ row: i + 1, v: at.map(c => c < 0 ? "" : clean(r[c])) }] : []);
  };
  const R = ["路線名", "路線"], EN = ["英語", "英語名"], ZH = ["中国語", "中国語名"];

  const info = Object.fromEntries((find("会社")?.rows || []).filter(Boolean).map(r => [key(r[0]), clean(r[1])]));
  const name = info["会社名"];
  if (!name) errors.push("「会社」シートに会社名がありません。");
  const pick = (k, yes, no) => {
    const v = info[k];
    if (v && v !== yes && v !== no) errors.push(`「会社」シートの${k}は「${yes}」か「${no}」で書いてください。`);
    return v === yes;
  };
  const company = { id: name, name, ic: pick("ICカード", "使える", "使えない"), routes: [] };

  const routes = new Map();
  for (const { row, v: [ja, no, en, zh] } of table("路線", [R, ["路線番号", "系統番号", "番号", "系統"], EN, ZH], true)) {
    if (!ja) { errors.push(`「路線」${row}行目：路線名がありません。`); continue; }
    if (routes.has(key(ja))) { errors.push(`「路線」${row}行目：「${ja}」が重複しています。`); continue; }
    routes.set(key(ja), { id: `${name}/${ja}`, no, ja, en: en || ja, zh: zh || ja, noEn: !en, noZh: !zh, stops: [] });
  }

  let last = "", noEn = 0, noZh = 0;
  for (const { row, v: [r, ja, en, zh] } of table("停留所", [R, ["停留所名", "停留所", "バス停"], EN, ZH], true)) {
    last = r || last; // 路線名が空欄（結合セルなど）なら上の行と同じ路線
    if (!ja) { errors.push(`「停留所」${row}行目：停留所名がありません。`); continue; }
    const t = routes.get(key(last));
    if (!t) { errors.push(`「停留所」${row}行目：路線「${last}」が「路線」シートにありません。`); continue; }
    if (!en) noEn++; if (!zh) noZh++;
    t.stops.push({ ja, en: en || ja, zh: zh || ja });
  }

  for (const { noEn: a, noZh: b, ...r } of routes.values()) {
    if (a) noEn++; if (b) noZh++;
    if (r.stops.length < 2) errors.push(`「${r.ja}」の停留所が2つ以上ありません。`);
    company.routes.push(r);
  }
  if (!routes.size && !errors.length) errors.push("「路線」シートに路線がありません。");
  if (noEn) warns.push(`英語名が空欄のものが${noEn}件あります。登録したあとに自動で作ります（通信が必要です）。`);
  if (noZh) warns.push(`中国語名が空欄のものが${noZh}件あります。日本語のまま表示します。`);
  return { company, errors, warns };
}

async function loadBook(file) {
  try {
    if (file.size > 10e6) throw new Error("ファイルが大きすぎます（10MBまで）。");
    return parseBook(await readXlsx(await file.arrayBuffer()));
  } catch (e) {
    return { errors: [/[ぁ-ん]/.test(e.message) ? e.message : "ファイルを読み取れませんでした。Excelで開いて保存し直してから、もう一度選んでください。"], warns: [] };
  }
}
