"use strict";
// Excel（.xlsx）を端末内で読み取り、バス会社のデータに変換する。外部には送信しない。

// ---------- .xlsx（zip＋XML）の読み取り ----------
async function readXlsx(buf) {
  const d = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  if (buf.byteLength > 4 && d.getUint32(0) === 0xD0CF11E0) throw new Error("古い形式（.xls）か、パスワード付きのファイルです。Excelで「.xlsx」形式・パスワードなしで保存し直してください。");
  let e = buf.byteLength - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("Excelファイル（.xlsx）として読み取れませんでした。");
  const dir = {};
  for (let i = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true); i--;) {
    const nl = d.getUint16(p + 28, true);
    dir[dec.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: d.getUint16(p + 10, true), size: d.getUint32(p + 20, true), at: d.getUint32(p + 42, true) };
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  const xml = async name => {
    const f = dir[name];
    if (!f) return null;
    const s = f.at + 30 + d.getUint16(f.at + 26, true) + d.getUint16(f.at + 28, true);
    const raw = new Blob([u8.subarray(s, s + f.size)]);
    const text = await (f.m ? new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))) : raw).text();
    return new DOMParser().parseFromString(text, "application/xml");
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
const price = v => { const n = Number(key(v).replace(/[,円¥]/g, "")); return Number.isInteger(n) && n > 0 && n < 100000 ? n : null; };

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
  const company = { id: name, name, ic: pick("ICカード", "使える", "使えない"), childDown: pick("子ども運賃の端数", "切り捨て", "切り上げ"), routes: [] };

  const routes = new Map();
  for (const { row, v: [ja, en, zh, mode, flat] } of table("路線", [R, EN, ZH, ["運賃形態"], ["均一運賃"]], true)) {
    if (!ja) { errors.push(`「路線」${row}行目：路線名がありません。`); continue; }
    if (routes.has(key(ja))) { errors.push(`「路線」${row}行目：「${ja}」が重複しています。`); continue; }
    if (flat && !price(flat)) errors.push(`「路線」${row}行目：均一運賃「${flat}」が金額ではありません。`);
    if (mode && !["均一", "区間数", "運賃表"].includes(key(mode))) errors.push(`「路線」${row}行目：運賃形態「${mode}」は使えません。均一・区間数・運賃表から選んでください。`);
    routes.set(key(ja), { id: `${name}/${ja}`, ja, en: en || ja, zh: zh || ja, noEn: !en, noZh: !zh, mode: key(mode), price: price(flat), stops: [] });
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

  const steps = {}; // 路線名（空欄は全路線共通）→ 区間数ごとの運賃
  for (const { row, v: [r, n, p] } of table("区間運賃", [R, ["区間数"], ["運賃"]], false)) {
    const c = Number(key(n));
    if (r && !routes.has(key(r))) errors.push(`「区間運賃」${row}行目：路線「${r}」が「路線」シートにありません。`);
    else if (!Number.isInteger(c) || c < 1 || !price(p)) errors.push(`「区間運賃」${row}行目：区間数か運賃が正しい数字ではありません。`);
    else (steps[key(r)] ??= [])[c - 1] = price(p);
  }

  const grids = new Map();
  for (const s of book.filter(s => key(s.name).startsWith("運賃表"))) {
    const t = routes.get(key(s.rows[0]?.[0]));
    if (!t) { errors.push(`「${s.name}」シート：左上（A1）の路線名「${clean(s.rows[0]?.[0])}」が「路線」シートにありません。`); continue; }
    if (grids.has(t)) { errors.push(`「${s.name}」シート：「${t.ja}」の運賃表が2つあります。`); continue; }
    const names = t.stops.map(x => key(x.ja)), n = names.length;
    // 並びが停留所シートと同じなら順番で、違えば名前で対応づける
    const locate = (list, what) => {
      if (list.length === n && list.every((x, i) => x === names[i])) return list.map((_, i) => i);
      return list.map(x => {
        if (!x) return -1;
        const i = names.indexOf(x);
        if (i < 0) errors.push(`「${s.name}」シート：${what}の停留所「${x}」が「停留所」シートの${t.ja}にありません。`);
        else if (names.lastIndexOf(x) !== i) errors.push(`「${s.name}」シート：「${x}」が路線内に複数あるため、停留所を「停留所」シートと同じ順に並べてください。`);
        return i;
      });
    };
    const body = Array.from(s.rows).slice(1).filter(r => r?.some(c => clean(c)));
    const cols = locate(Array.from(s.rows[0]).slice(1).map(key), "1行目"), rows = locate(body.map(r => key(r[0])), "A列");
    const m = t.stops.map(() => []);
    body.forEach((r, y) => cols.forEach((x, cx) => {
      const v = clean(r[cx + 1]), a = Math.min(rows[y], x), b = Math.max(rows[y], x);
      if (!v || a < 0 || a === b || /^[-ー―–—]$/.test(v)) return;
      const p = price(v), at = `「${s.name}」シート：${t.stops[a].ja}〜${t.stops[b].ja}`;
      if (!p) errors.push(`${at}の運賃「${v}」が金額ではありません。`);
      else if (m[a][b] && m[a][b] !== p) errors.push(`${at}に違う金額（${m[a][b]}円と${p}円）があります。`);
      else m[a][b] = p;
    }));
    grids.set(t, m);
  }

  for (const [k, t] of routes) {
    const { mode, price: flat, noEn: a, noZh: b, ...r } = t, n = r.stops.length;
    if (a) noEn++; if (b) noZh++;
    if (n < 2) { errors.push(`「${r.ja}」の停留所が2つ以上ありません。`); continue; }
    const kind = mode || (flat ? "均一" : grids.has(t) ? "運賃表" : "区間数");
    if (kind === "均一") { if (flat) r.flat = flat; else errors.push(`「${r.ja}」の均一運賃が書かれていません。`); }
    else {
      if (kind === "運賃表") r.grid = grids.get(t); else r.steps = steps[k] || steps[""];
      if (!r.grid && !r.steps) errors.push(`「${r.ja}」の${kind === "運賃表" ? "運賃表シート" : "区間運賃"}がありません。`);
      else {
        const miss = [];
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!(r.grid ? r.grid[i][j] : r.steps[j - i - 1])) miss.push(`${r.stops[i].ja}〜${r.stops[j].ja}`);
        if (miss.length) warns.push(`「${r.ja}」に運賃のない組み合わせが${miss.length}件あります（${miss[0]}など）。その場合は金額を手で入力します。`);
      }
    }
    company.routes.push(r);
  }
  if (!routes.size && !errors.length) errors.push("「路線」シートに路線がありません。");
  if (noEn) warns.push(`英語名が空欄のものが${noEn}件あります。日本語のまま表示します。`);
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
