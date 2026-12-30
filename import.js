"use strict";
// Excel（.xlsx）を端末内で読み取り、路線のデータに変換する。外部には送信しない。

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
// 細工したファイルや大きすぎる表で、端末の動きが止まらないようにする上限
const BOOK = { bytes: 50e6, rows: 50000, cols: 1000, cells: 2e6, text: 2e7, cell: 8000 };
const tooLarge = () => new Error("表が大きすぎて読み取れません。必要な路線だけを別のファイルに分けてください。");
async function readXlsx(buf) {
  if (buf.byteLength > 4 && new DataView(buf).getUint32(0) === 0xD0CF11E0) throw new Error("古い形式（.xls）か、パスワード付きのファイルです。Excelで「.xlsx」形式・パスワードなしで保存し直してください。");
  const open = unzip(buf);
  if (!open) throw new Error("Excelファイル（.xlsx）として読み取れませんでした。");
  let bytes = 0, cells = 0, text = 0; // ファイル全体の合計
  const xml = async name => {
    const f = open(name), out = [];
    if (!f) return null;
    for (const rd = f.getReader(); ;) {
      const { done, value } = await rd.read();
      if (done) break;
      if ((bytes += value.length) > BOOK.bytes) { rd.cancel().catch(() => {}); throw tooLarge(); }
      out.push(value);
    }
    return new DOMParser().parseFromString(await new Blob(out).text(), "application/xml");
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
      const y = row - 1, x = [...col].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1;
      const v = all(c, "v")[0]?.textContent ?? "", type = c.getAttribute("t");
      const val = (type === "s" ? shared[+v] : type === "inlineStr" ? str(c) : v)?.slice(0, BOOK.cell);
      if (!val) continue;
      if (y >= BOOK.rows || x >= BOOK.cols || (text += val.length) > BOOK.text) throw tooLarge();
      (rows[y] ??= [])[x] = val;
    }
    // 結合したセルは、左上の値を全体に入れる
    for (const x of all(doc, "mergeCell")) {
      const p = (x.getAttribute("ref") || "").match(/[A-Z]+|\d+/g) || [], n = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
      if (p.length !== 4) continue;
      const [c1, r1, c2, r2] = [n(p[0]), p[1] - 1, n(p[2]), p[3] - 1], v = rows[r1]?.[c1];
      if (!v || (c2 - c1 + 1) * (r2 - r1 + 1) > 2000) continue;
      const area = (c2 - c1 + 1) * (r2 - r1 + 1);
      if ((cells += area) > BOOK.cells || (text += area * v.length) > BOOK.text) throw tooLarge();
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) (rows[r] ??= [])[c] = v;
    }
    // 空いている欄も含めた、表の広さ
    if ((cells += rows.length * rows.reduce((a, r) => Math.max(a, r.length), 0)) > BOOK.cells) throw tooLarge();
    book.push({ name: s.getAttribute("name").trim(), hidden: /hidden/i.test(s.getAttribute("state") || ""), rows: Array.from(rows, r => r || []) });
  }
  return book;
}

// ---------- 表 → 路線のデータ ----------
// 会社ごとに表の形が違うので、見出しと中身から「路線番号・路線名・停留所」の場所を見分ける。
//   縦の表：1行に1停留所（番号・路線名・停留所名の列）
//   列が路線：1列に1路線で、停留所が下に並ぶ　／　行が路線：1行に1路線で、停留所が右に並ぶ
//   シートが路線：路線ごとにシートや枠が分かれ、停留所だけが並ぶ（時刻表など）
// 見えない文字（幅のない文字、並び順を変える文字、字形を選ぶ文字、タグ文字など）を取り除く。貼り付けた文やURLに紛れ込む
const HIDDEN = /[\u{AD}\u{34F}\u{61C}\u{115F}\u{1160}\u{17B4}\u{17B5}\u{180B}-\u{180F}\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2060}-\u{206F}\u{2800}\u{3164}\u{FE00}-\u{FE0F}\u{FEFF}\u{FFA0}\u{E0000}-\u{E01EF}]/gu;
const visible = v => String(v ?? "").replace(HIDDEN, "");
const clean = v => visible(v).replace(/\s+/g, " ").trim();
const key = v => clean(v).normalize("NFKC").replace(/\s/g, "");
const LABELS = [
  ["skip", /^(停留所|バス停|標柱)(番号|コード|ID|No\.?)$/i],
  ["order", /^((停車|停留所|バス停|通過|運行)?(順|順番|順序|順位|連番)|項番|通番)$/],
  ["no", /^(路線|系統|運行系統|ルート)(番号|No\.?|コード|記号|ID)$|^系統$|^行先番号$/i],
  ["weakNo", /^(番号|No\.?|#)$/i], // 路線番号のことも、ただの通し番号のこともある
  ["name", /^(路線|系統|運行系統|ルート|線)(名|名称)$|^(路線|運行系統|ルート|線名)$/],
  ["stop", /^(停留所|バス停|停留場|停車場|駅|駅・停留所|停車地|経由地|経由|経由停留所|主な経由地|主な停留所|起点|始点|始発|始発地|終点|終着|終着地)(名|名称|一覧)?\d*$|^第\d+停留所$/],
  ["yomi", /^(よみ|読み|よみがな|読み仮名|読みがな|ふりがな|フリガナ|カナ|かな|(停留所|バス停)(名)?\(?(よみ|読み|よみがな|ふりがな|フリガナ|カナ|かな)\)?)$/],
  ["en", /^(英語|英語表記|英語名|英名|英字|English|ローマ字|(停留所|バス停)(名)?\(?(英語|英字|ローマ字)\)?)$/i],
  ["zh", /^(中国語|中国語名|中国語表記|簡体字)$/],
  ["dir", /^(方向|方面|上下|上下線|上下区分|上り下り|上り・下り|往復|往復区分|行先|行き先|行先名)$/],
];
const labelOf = t => { const k = key(t).replace(/[::]$/, "").replace(/\((必須|任意|正式名称?)\)$/, ""); return LABELS.find(([, re]) => re.test(k))?.[0] || ""; };
const NO_RE = "[A-Za-z]{0,3}-?\\d{1,4}(?:-\\d{1,2})?[A-Za-z]?|[^\\d\\s\\[\\]()]{1,2}\\d{1,3}";
// 「12 青葉線」「[12]青葉線」「青葉線（12）」「12系統」などを、番号と路線名に分ける
function splitRoute(text) {
  const t = clean(text).normalize("NFKC").replace(/^(路線番号|系統番号|路線名|路線|系統)[::]\s*/, "");
  let m = new RegExp(`^[\\[(【]?(${NO_RE})[\\])】]?(?:番系統|号系統|系統|番(?!町|丁))?(?=$|[\\s::・_/\\])】-]|[^\\d\\x00-\\x7f])[\\s::・_/-]*(.*)$`).exec(t);
  if (m && !/^(丁目|条|号線|番町|世紀|月|日|年)/.test(m[2])) return { no: m[1], ja: m[2].trim() };
  m = new RegExp(`^(.*\\S)\\s*[\\[(【](${NO_RE})(?:番|系統)?[\\])】]$`).exec(t);
  return m ? { no: m[2], ja: m[1] } : { no: "", ja: t };
}
const isId = t => { const k = key(t); return !!k && !labelOf(k) && (new RegExp(`^(${NO_RE})(系統|番)?$`).test(k) || /(線|系統|ルート|循環|便)(\(.*\))?$/.test(k)); };
const NOTE = /[。※]|^(備考|注意?|合計|計|所要時間|距離|運賃|始発|終発|終バス|平日|土曜|土日祝|日祝|休日|通過|経由|上り|下り|往路|復路|作成|更新|改正|現在|出典|停留所数)([:: ].*|時刻|日)?$|\d+年\d+月/;
const isStop = t => { const k = key(t); return JA.test(k) && k.length <= 40 && !labelOf(k) && !NOTE.test(k) && !/^[\d:.()時分円km]+$/.test(k); };
// 1つの欄に「A→B→C」とまとめて書かれていれば分ける。欄の中の改行は、3つ以上なら区切り、2つなら折り返しとみなす
function stopsIn(v) {
  const raw = visible(v).trim(), lines = raw.split(/\r?\n/).map(clean).filter(Boolean);
  const parts = lines.length > 2 ? lines : lines.join("").split(/\s*(?:→|⇒|➡|⇔|↔|、|，)\s*/);
  return parts.map(x => cleanStop(clean(x).replace(/^(?:[①-⑳]|\(?\d{1,3}[.)、::]|\(\d{1,3}\))\s*/, ""))).filter(isStop);
}

function parseSheet(sheet, seen) {
  const g = sheet.rows.map(r => [...(r || [])].map(c => c ?? "")).map(r => r.some(c => clean(c).startsWith("（記入例）")) ? [] : r);
  while (g.length < sheet.rows.length) g.push([]);
  const G = Array.from(g, r => r || []), at = (r, c) => G[r]?.[c] ?? "", lab = (r, c) => labelOf(at(r, c));
  const wide = Math.max(0, ...G.map(r => r.length)), cols = [...Array(wide).keys()], filled = r => cols.filter(c => clean(at(r, c)));
  const all = G.map((_, r) => r).filter(r => filled(r).length), out = [];
  if (!all.length) return out;
  const route = (no, ja, dir = "") => { // 番号の欄に「12 青葉線」と書かれている場合や、番号の欄がない場合にも対応する
    no = clean(no); ja = clean(ja);
    const a = splitRoute(no), b = splitRoute(ja);
    const x = !no ? b : a.no ? { no: a.no, ja: ja || a.ja } : { no: b.no, ja: ja ? b.ja : no };
    if (x.no && b.no === x.no && b.ja) x.ja = b.ja; // 番号と名前の両方に番号がある
    const r = { no: x.no, ja: x.ja, dir: clean(dir), stops: [] };
    out.push(r); return r;
  };
  const put = (r, v, more = {}) => {
    const list = stopsIn(v);
    if (!list.length && JA.test(clean(v)) && !labelOf(v)) seen.push(clean(v));
    for (const ja of list) r.stops.push({ ja, ...(list.length === 1 ? more : {}) });
  };
  // 見出しがないときの路線名：上のほうの欄 → シート名
  const title = (upto, c) => {
    for (let r = upto - 1; r >= 0; r--) for (const x of c === undefined ? filled(r) : [c]) { const t = clean(at(r, x)); if (t && !labelOf(t) && (isId(t) || splitRoute(t).no)) return t; }
    return /^(Sheet|シート)\s*\d*$|停留所|バス停|一覧|時刻表$/i.test(sheet.name) ? "" : sheet.name;
  };
  const longRows = (rows, sc, more, get) => { // 1行に1停留所
    for (const r of rows) {
      if (lab(r, sc)) continue; // ページごとに繰り返される見出し
      const t = get(r); if (t && clean(at(r, sc))) put(t, at(r, sc), Object.fromEntries(Object.entries(more).map(([k, c]) => [k, k === "yomi" ? toHira(clean(at(r, c))) : clean(at(r, c))])));
    }
  };
  const extra = r => Object.fromEntries(["yomi", "en", "zh"].map(k => [k, cols.find(c => lab(r, c) === k)]).filter(x => x[1] !== undefined));

  // ---- 「路線番号 | 11 | 12 | …」のように、見出しの右に値が並ぶ表 ----
  const side = [];
  for (const r of all) for (const c of filled(r)) {
    const k = lab(r, c);
    if ((k === "no" || k === "name") && filled(r).some(x => x > c) && !filled(r).some(x => x !== c && lab(r, x))) { side.push({ r, c, k }); break; }
  }
  const under = side[0] && all.filter(r => r > side[0].r && clean(at(r, side[0].c)) && !lab(r, side[0].c));
  if (side.length && !(under.length > 1 && under.filter(r => isId(at(r, side[0].c))).length * 2 >= under.length)) {
    const blocks = []; // 同じ見出しがもう一度出たら、次の枠とみなす
    for (const s of side) { const b = blocks.at(-1); if (!b || b[s.k]) blocks.push({ c: s.c, start: s.r, last: s.r, [s.k]: s }); else { b[s.k] = s; b.last = s.r; } }
    blocks.forEach((b, i) => {
      const body = all.filter(r => r > b.last && r < (blocks[i + 1]?.start ?? Infinity) && !NOTE.test(key(at(r, b.c))));
      const val = (k, c) => b[k] ? at(b[k].r, c) : "", vals = cols.filter(c => c > b.c && (clean(val("no", c)) || clean(val("name", c))));
      const count = c => body.filter(r => stopsIn(at(r, c)).length).length;
      const head = body.find((r, n) => cols.some(c => lab(r, c) === "stop" && n + 1 < body.length && isStop(at(body[n + 1], c)))), sc = head !== undefined && cols.find(c => lab(head, c) === "stop" && isStop(at(body[body.indexOf(head) + 1], c)));
      if (vals.length === 1 || (head !== undefined && !vals.includes(sc))) {
        const t = route(val("no", vals[0]), val("name", vals[0])), row = body.find(r => cols.filter(c => c > b.c && isStop(at(r, c))).length > 2);
        if (head !== undefined) longRows(body.filter(r => r > head), sc, extra(head), () => t);
        else if (row !== undefined && count(vals[0]) < 3) for (const r of body) for (const c of cols) { if (c > b.c) put(t, at(r, c)); }
        else { const best = cols.reduce((a, c) => count(c) > count(a) ? c : a, vals[0]); for (const r of body) put(t, at(r, best)); }
      } else for (const c of vals) { const t = route(val("no", c), val("name", c)); for (const r of body) put(t, at(r, c)); }
    });
    return out;
  }

  // ---- 見出しの行がある表 ----
  const h = all.find(r => cols.some(c => ["no", "name", "stop"].includes(lab(r, c))));
  if (h !== undefined) {
    const find = k => cols.find(c => lab(h, c) === k), stopCols = cols.filter(c => lab(h, c) === "stop"), body = all.filter(r => r > h);
    let no = find("no"), order = find("order");
    const name = find("name"), dir = find("dir"), weak = find("weakNo");
    if (weak !== undefined) { // 1, 2, 3… と続くなら通し番号
      const v = body.map(r => key(at(r, weak))).filter(Boolean), seq = v.length > 2 && v.filter((x, i) => i && +x === +v[i - 1] + 1).length * 2 >= v.length;
      if (no === undefined && !(seq && name !== undefined) && !(seq && stopCols.length)) no = weak; else order ??= weak;
    }
    const id = no !== undefined || name !== undefined, from = Math.max(no ?? -1, name ?? -1), rest = cols.filter(c => c > from && (lab(h, c) === "stop" || /^\d*$/.test(key(at(h, c))))); // 備考など、ほかの見出しの列は使わない
    const perRow = r => new Set(rest.map(c => at(r, c)).filter(isStop)).size;
    if (id && (stopCols.length > 1 || body.filter(r => perRow(r) > 1).length * 2 > body.length)) { // 1行に1路線
      let t = null, last = "";
      for (const r of body) {
        const n = no === undefined ? "" : clean(at(r, no)), j = name === undefined ? "" : clean(at(r, name));
        if (labelOf(n) || labelOf(j)) continue;
        const d = dir === undefined ? "" : at(r, dir), k = [n, j, d].join("\n");
        if ((n || j) && k !== last) { t = route(n, j, d); last = k; }
        if (t) for (const c of rest) put(t, at(r, c));
      }
      return out;
    }
    if (stopCols.length) {
      if (!id && stopCols.length > 1) { // 停留所名の列だけがいくつも並ぶ
        for (const c of stopCols) { const t = route("", title(h, c)); for (const r of body) if (!lab(r, c)) put(t, at(r, c)); }
        return out;
      }
      let t = null, n = "", j = "", d = "", first = "";
      if (!id) t = route("", title(h));
      longRows(body, stopCols[0], extra(h), r => {
        const n2 = no === undefined ? "" : clean(at(r, no)), j2 = name === undefined ? "" : clean(at(r, name)), d2 = dir === undefined ? "" : clean(at(r, dir)), o = order === undefined ? "" : key(at(r, order));
        // 番号や路線名が空欄（結合したセルなど）なら、上の行と同じ路線
        const change = (n2 && n2 !== n) || (j2 && j2 !== j) || (d2 && d2 !== d) || (o && t?.stops.length && o === first);
        if (change || !t) {
          if (n2 && n2 !== n) j = "";
          n = n2 || n; j = j2 || j; d = d2 || d; first = o;
          if (!id) t = t && !t.stops.length ? t : route("", title(h), d);
          else t = n || j ? out.find(x => x.src === n + "\n" + j + "\n" + d && !(o && o === first && x.stops.length && order !== undefined)) || Object.assign(route(n, j, d), { src: n + "\n" + j + "\n" + d }) : null;
        }
        return t;
      });
      return out;
    }
    if (id) return out; // 番号と名前だけの一覧
  }

  // ---- 見出しのない表 ----
  const many = all.filter(r => filled(r).length > 1), top = many[0];
  if (top !== undefined && filled(top).every(c => isId(at(top, c)))) { // 1行目に路線、その下に停留所
    const next = many[1], two = next !== undefined && filled(next).every(c => isId(at(next, c)));
    const kind = c => !!splitRoute(at(top, c)).no && !splitRoute(at(top, c)).ja;
    if (filled(top).every(c => kind(c) === kind(filled(top)[0]))) { // 「10｜青葉線」のような1路線分の行ではない
      for (const c of filled(top)) { const t = two ? route(at(top, c), at(next, c)) : route("", at(top, c)); for (const r of all) if (r > (two ? next : top)) put(t, at(r, c)); }
      return out;
    }
  }
  const idCols = cols.filter(c => { const v = all.filter(r => clean(at(r, c))); return v.length && v.filter(r => isId(at(r, c))).length * 3 >= v.length * 2; }).slice(0, 2);
  if (idCols.length && many.length) {
    const rest = cols.filter(c => c > idCols.at(-1));
    let t = null, last = "";
    for (const r of all) {
      const v = idCols.map(c => clean(at(r, c))), k = v.join("\n");
      if (v.some(Boolean) && k !== last) { t = idCols.length > 1 ? route(v[0], v[1]) : route("", v[0]); last = k; }
      if (t) for (const c of rest) put(t, at(r, c));
    }
    return out;
  }
  const count = c => all.filter(r => isStop(at(r, c)) && !isId(at(r, c))).length, best = cols.reduce((a, c) => count(c) > count(a) ? c : a, 0);
  const t = route("", title(all.find(r => isStop(at(r, best)) && !isId(at(r, best))) ?? 0));
  for (const r of all) if (!isId(at(r, best))) put(t, at(r, best));
  return out;
}

function parseBook(book) {
  const seen = [], list = [], names = new Map();
  const use = book.filter(s => !s.hidden && !/^(説明|使い方|目次|凡例|表紙|記入例)$/.test(key(s.name)));
  const found = use.flatMap(s => {
    const r = parseSheet(s, seen);
    for (const x of r) if (x.no && x.ja) names.set(key(x.ja), x.no);
    return r;
  });
  // 番号と路線名だけの一覧が別のシートにあれば、番号を補う
  for (const s of use) for (const [i, row] of [...s.rows].entries()) {
    const n = row?.findIndex(c => labelOf(c) === "no") ?? -1, j = row?.findIndex(c => labelOf(c) === "name") ?? -1;
    if (n >= 0 && j >= 0) { for (const r of s.rows.slice(i + 1)) if (clean(r?.[n]) && clean(r?.[j])) names.set(key(r[j]), clean(r[n])); break; }
  }
  const same = (a, b) => a.length === b.length && a.every((x, i) => x.ja === b[i].ja);
  for (const r of found) {
    r.stops = inRow(r.stops);
    if (r.stops.length < 2) continue;
    r.no ||= names.get(key(r.ja)) || "";
    if (r.no.length > 8) { r.ja = clean(r.no + " " + r.ja); r.no = ""; }
    const twins = list.filter(x => x.no === r.no && x.base === r.ja);
    if (twins.some(x => same(x.stops, r.stops) || same([...x.stops].reverse(), r.stops))) continue; // 折り返しは逆順で使えるので、1つにまとめる
    list.push({ no: r.no, base: r.ja, ja: twins.length ? `${r.ja}（${r.dir || twins.length + 1}）` : r.ja, stops: r.stops });
  }
  const errors = list.length ? [] : ["路線と停留所を見つけられませんでした。"];
  return { routes: list.map(({ base, ...r }) => r), errors, warns: [...new Set(seen)] };
}

async function loadBook(file) {
  try {
    if (file.size > 10e6) throw new Error("ファイルが大きすぎます（10MBまで）。");
    return parseBook(await readXlsx(await file.arrayBuffer()));
  } catch (e) {
    return { errors: [/[ぁ-ん]/.test(e.message) ? e.message : "ファイルを読み取れませんでした。Excelで開いて保存し直してから、もう一度選んでください。"], warns: [] };
  }
}
