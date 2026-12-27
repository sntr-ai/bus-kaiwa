"use strict";
// バス会社が公開している路線データ（標準的なバス情報フォーマット、GTFS-JP）を読み込む。
// 一覧と配布元：GTFSデータリポジトリ https://gtfs-data.jp/
const GTFS_API = "https://api.gtfs-data.jp/v2/files";
const PREFS = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(" ");

let feedList = null;
const loadFeeds = () => feedList ??= fetch(GTFS_API).then(r => { if (!r.ok) throw new Error("feeds"); return r.json(); }).then(j => {
  // 同じ路線データに複数の期間があるときは、今日使えるものを優先する
  const day = new Date().toLocaleDateString("sv"), best = new Map();
  const rank = x => (x.file_from_date <= day ? 1 : 0) + (x.file_to_date >= day ? 2 : 0);
  for (const x of j.body) {
    const k = x.organization_id + "/" + x.feed_id, o = best.get(k);
    if (!o || rank(x) > rank(o) || (rank(x) === rank(o) && x.file_from_date > o.file_from_date)) best.set(k, x);
  }
  return [...best.values()].map(x => ({ key: x.organization_id + "/" + x.feed_id, org: x.organization_name, name: x.feed_name, pref: x.feed_pref_id, url: x.file_url, to: x.file_to_date, license: x.feed_license_id }));
}).catch(e => { feedList = null; throw e; });

// 1行ずつ { 列名: 値 } で返す。時刻表は大きいので、全部をためずに流しながら読む
async function* csvRows(stream) {
  if (!stream) return;
  const rd = stream.pipeThrough(new TextDecoderStream()).getReader();
  let head = null, row = [], cell = "", quoted = false, wasQuote = false;
  const end = () => {
    row.push(cell); cell = "";
    const r = row; row = [];
    if (!head) { head = r.map(h => h.replace(/^\ufeff/, "").trim()); return null; }
    return r.length < 2 && !r[0] ? null : Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()]));
  };
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    for (const c of value) {
      if (quoted) { if (c === '"') { quoted = false; wasQuote = true; } else cell += c; continue; }
      if (c === '"') { if (wasQuote) cell += '"'; quoted = true; wasQuote = false; continue; }
      wasQuote = false;
      if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { const r = end(); if (r) yield r; }
      else if (c !== "\r") cell += c;
    }
  }
  if (cell || row.length) { const r = end(); if (r) yield r; }
}

async function parseGtfs(buf, meta) {
  const open = unzip(buf);
  if (!open || !open("routes.txt") || !open("stop_times.txt")) throw new Error("路線データ（GTFS）として読み取れませんでした。");
  const rows = async n => { const a = []; for await (const r of csvRows(open(n))) a.push(r); return a; };

  // 訳と読み。新旧どちらの書き方にも対応する
  const words = {};
  for await (const t of csvRows(open("translations.txt"))) {
    const l = (t.language || t.lang || "").toLowerCase(), k = l === "en" ? "en" : l === "ja-hrkt" ? "kana" : l.startsWith("zh") && !/hant|tw|hk/.test(l) ? "zh" : null;
    if (!k || !t.translation || (t.table_name && !["stops", "routes"].includes(t.table_name)) || (t.field_name && !["stop_name", "route_long_name", "route_short_name"].includes(t.field_name))) continue;
    const kind = t.table_name || "any", f = t.field_name === "route_short_name" ? "short" : "";
    if (t.record_id) (words[`${kind}${f}#${t.record_id}`] ??= {})[k] = t.translation;
    if (t.field_value || t.trans_id) (words[`${kind}=${t.field_value || t.trans_id}`] ??= {})[k] = t.translation;
  }
  const word = (kind, id, ja) => ({ ...words["any=" + ja], ...words[`${kind}=${ja}`], ...words[`${kind}#${id}`] });

  const stopOf = new Map(), table = [], at = new Map();
  for (const s of await rows("stops.txt")) {
    const ja = s.stop_name, w = word("stops", s.stop_id, ja);
    if (!at.has(ja)) { at.set(ja, table.length); table.push({ ja }); }
    const o = table[at.get(ja)];
    o.en ||= w.en; o.zh ||= w.zh; o.kana ||= w.kana;
    stopOf.set(s.stop_id, at.get(ja));
  }

  const groups = new Map(), groupOf = new Map();
  for (const r of await rows("routes.txt")) {
    const long = r.route_long_name, short = r.route_short_name, ja = long || short || "名前のない路線", no = long && short && short.length <= 8 && short !== long ? short : "";
    const k = no + "|" + ja, w = word("routes", r.route_id, ja), ws = words["routesshort#" + r.route_id] || {};
    if (!groups.has(k)) groups.set(k, { ja, no, w: long ? w : { ...w, ...ws }, seqs: new Map() });
    groupOf.set(r.route_id, groups.get(k));
  }

  // 同じ運行系統の便は1つだけ調べる
  const trips = new Map(), seen = new Set();
  for await (const t of csvRows(open("trips.txt"))) {
    if (!groupOf.has(t.route_id)) continue;
    if (t.jp_pattern_id) { const k = [t.route_id, t.jp_pattern_id, t.direction_id, t.shape_id, t.trip_headsign].join("|"); if (seen.has(k)) continue; seen.add(k); }
    trips.set(t.trip_id, { g: groupOf.get(t.route_id), list: [] });
  }
  for await (const s of csvRows(open("stop_times.txt"))) {
    const i = stopOf.get(s.stop_id);
    if (i !== undefined) trips.get(s.trip_id)?.list.push([+s.stop_sequence, i]);
  }
  for (const { g, list } of trips.values()) {
    const seq = list.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter((x, i, a) => x !== a[i - 1]);
    if (seq.length > 1) g.seqs.set(seq.join(","), seq);
  }

  // 途中の停留所からの便など、同じ行き先のもっと長い系統に含まれるものは省く
  const within = (a, b) => { let i = 0; for (const x of b) if (x === a[i]) i++; return i === a.length; };
  const used = new Map(), stops = [], routes = [];
  const add = i => { if (!used.has(i)) { used.set(i, stops.length); const { ja, en, zh, kana } = table[i]; stops.push([ja, en || (kana && englishFromKana(ja, kana)) || ja, zh || ja]); } return used.get(i); };
  for (const g of groups.values()) {
    const kept = [];
    for (const q of [...g.seqs.values()].sort((a, b) => b.length - a.length)) if (!kept.some(k => k.at(-1) === q.at(-1) && within(q, k))) kept.push(q);
    if (!kept.length) continue;
    routes.push({ id: `${meta.id}/${g.no}|${g.ja}`, no: g.no, ja: g.ja, en: g.w.en || (g.w.kana && englishFromKana(g.ja, g.w.kana, true)) || g.ja, zh: g.w.zh || g.ja, pats: kept.map(q => q.map(add)) });
  }
  if (!routes.length) throw new Error("このデータには、使える路線がありませんでした。");
  if (!meta.name) meta = { ...meta, name: (await rows("agency.txt"))[0]?.agency_name || "公開データ" };
  return { ...meta, ic: false, table: stops, routes };
}
