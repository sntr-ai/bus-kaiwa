"use strict";
// 日本語の停留所名から英語名を作る。駅・城などは英訳し、固有名詞は読みをローマ字にする。
// 公式の英語名ではないので、必ず人が確かめて直せるようにしておく。

const EN_WORDS = {
  駅前: "Station", 駅: "Station", 空港: "Airport", 港: "Port", バスターミナル: "Bus Terminal", ターミナル: "Terminal", バスセンター: "Bus Center", フェリー乗り場: "Ferry Terminal", 乗り場: "Boarding Area",
  車庫: "Bus Depot", 営業所: "Bus Office", 東口: "East Exit", 西口: "West Exit", 南口: "South Exit", 北口: "North Exit", 中央口: "Central Exit", 入口: "Entrance", 入り口: "Entrance", 正門: "Main Gate", 登山口: "Trailhead",
  県庁: "Prefectural Office", 市役所: "City Hall", 区役所: "Ward Office", 町役場: "Town Hall", 村役場: "Village Office", 役場: "Town Hall", 支所: "Branch Office", 合同庁舎: "Government Office", 裁判所: "Courthouse",
  警察署: "Police Station", 消防署: "Fire Station", 郵便局: "Post Office", 銀行: "Bank", 公民館: "Community Center", 市民センター: "Community Center", 保健所: "Health Center", 会館: "Hall", 文化ホール: "Culture Hall", ホール: "Hall",
  病院: "Hospital", 医療センター: "Medical Center", 医院: "Clinic", 大学病院: "University Hospital", 大学: "University", 高等学校: "High School", 高校: "High School", 中学校: "Junior High School", 小学校: "Elementary School", 幼稚園: "Kindergarten", 保育園: "Nursery School", 学校: "School", 学園: "School",
  美術館: "Art Museum", 博物館: "Museum", 資料館: "Museum", 記念館: "Memorial Museum", 図書館: "Library", 水族館: "Aquarium", 動物園: "Zoo", 植物園: "Botanical Garden", 遊園地: "Amusement Park", 体育館: "Gymnasium", 競技場: "Stadium", 球場: "Baseball Stadium", 運動公園: "Sports Park", プール: "Pool",
  兼六園: "Kenrokuen Garden", 城址公園: "Castle Ruins Park", 城跡: "Castle Ruins", 城址: "Castle Ruins", 城: "Castle", 公園: "Park", 緑地: "Green Park", 庭園: "Garden", 広場: "Square", 展望台: "Observation Deck", 灯台: "Lighthouse",
  神社: "Shrine", 大社: "Grand Shrine", 神宮: "Shrine", 温泉: "Onsen", スキー場: "Ski Resort", キャンプ場: "Campground", 海水浴場: "Beach", 海岸: "Coast", 渓谷: "Gorge", 高原: "Highlands", 滝: "Falls", 岬: "Cape", 道の駅: "Roadside Station", 茶屋街: "Teahouse District", 武家屋敷: "Samurai Residences", 観光案内所: "Tourist Information Center",
  市場: "Market", 商店街: "Shopping Street", ショッピングセンター: "Shopping Center", センター: "Center", ホテル: "Hotel", 旅館: "Ryokan", 工業団地: "Industrial Park", 団地: "Housing Complex", 住宅: "Housing", ニュータウン: "New Town", 工場: "Factory", 通り: "Street", 交差点: "Intersection", インター: "Interchange", トンネル: "Tunnel",
  県立: "Prefectural", 市立: "City", 市民: "City", 町立: "Town", 国立: "National", 県営: "Prefectural", 市営: "City", 総合: "General", 中央: "Central", 世紀: "Century",
};
const EN_ROUTE = { 線: "Line", 循環: "Loop", 市内: "City", 急行: "Express", 快速: "Rapid", 特急: "Limited Express", シャトル: "Shuttle" };

// ---------- かな → ローマ字（ヘボン式。長音の記号は付けない） ----------
const ROMA = (() => {
  const m = {}, put = (kana, list) => kana.split(" ").forEach((k, i) => m[k] = list.split(" ")[i]);
  put("ア イ ウ エ オ カ キ ク ケ コ サ シ ス セ ソ タ チ ツ テ ト ナ ニ ヌ ネ ノ ハ ヒ フ ヘ ホ マ ミ ム メ モ ヤ ユ ヨ ラ リ ル レ ロ ワ ヰ ヱ ヲ",
    "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa i e o");
  put("ガ ギ グ ゲ ゴ ザ ジ ズ ゼ ゾ ダ ヂ ヅ デ ド バ ビ ブ ベ ボ パ ピ プ ペ ポ ヴ ァ ィ ゥ ェ ォ", "ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po vu a i u e o");
  for (const [k, r] of Object.entries({ キ: "ky", ギ: "gy", シ: "sh", ジ: "j", チ: "ch", ヂ: "j", ニ: "ny", ヒ: "hy", ビ: "by", ピ: "py", ミ: "my", リ: "ry" })) ["ャ", "ュ", "ョ"].forEach((y, i) => m[k + y] = r + "auo"[i]);
  Object.assign(m, { ファ: "fa", フィ: "fi", フェ: "fe", フォ: "fo", ティ: "ti", ディ: "di", デュ: "dyu", シェ: "she", ジェ: "je", チェ: "che", ウィ: "wi", ウェ: "we", ウォ: "wo", ヴァ: "va", ヴィ: "vi", ヴェ: "ve", ヴォ: "vo" });
  return m;
})();
const toKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
function romaji(kana, reading) {
  const s = toKata(kana), rd = reading && toKata(reading);
  let out = "", double = false;
  for (let i = 0; i < s.length; i++) {
    let r = ROMA[s.slice(i, i + 2)], n = 2;
    if (!r) { r = ROMA[s[i]]; n = 1; }
    if (s[i] === "ッ") { double = true; continue; }
    if (s[i] === "ン") { out += /^[アイウエオヤユヨ]/.test(s.slice(i + 1)) ? "n'" : "n"; continue; }
    if (s[i] === "ー") { if (rd?.[i] === "イ") out += "i"; continue; } // 平和（ヘーワ）→ heiwa、東（トー）→ to
    if (!r) { out += s[i]; continue; }
    if (double) { out += r.startsWith("ch") ? "t" : r[0]; double = false; }
    out += r; i += n - 1;
  }
  return out;
}
// 手入力のひらがな用。発音の情報がないので、長音（おう・うう・おお）を規則で縮める
const kanaToRomaji = s => romaji(toKata(s).replace(/([オコソトノホモヨロゴゾドボポョ])[ウオ]/g, "$1").replace(/([ウクスツヌフムユルグズブプュ])ウ/g, "$1"));
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const JA = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;
const fixKana = s => s.replace(/[ぁ-ゖァ-ヺー]+/g, k => cap(kanaToRomaji(k)));

// ---------- 停留所名 → 英語名。読めない字があれば空文字を返す ----------
const KANSUJI = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function englishName(name, tokenize, isRoute) {
  const words = isRoute ? { ...EN_WORDS, ...EN_ROUTE } : EN_WORDS, keys = Object.keys(words).sort((a, b) => b.length - a.length);
  let bad = false;
  const read = s => {
    const parts = s.split(/([\x21-\x7e]+)/).filter(x => x.trim()).map(p => {
      if (/^[\x21-\x7e]+$/.test(p)) return p;
      return cap(tokenize(p).map((t, i, a) => {
        if (t.surface_form === "下" && i && i === a.length - 1) return "shita";
        if (/^[ヶケヵ]$/.test(t.surface_form)) return "ga";
        if (/^[ぁ-ゖァ-ヺー]+$/.test(t.surface_form)) return t.pronunciation && t.surface_form !== "は" && t.surface_form !== "へ" ? romaji(t.pronunciation, t.reading) : kanaToRomaji(t.surface_form);
        if (!t.pronunciation) { bad = true; return ""; }
        return romaji(t.pronunciation, t.reading);
      }).join(""));
    });
    return parts.join(" ");
  };
  const segment = seg => {
    let s = seg.trim();
    const tail = [];
    for (let hit = true; s && hit;) {
      hit = false;
      if (s.length > 1 && s.endsWith("前")) { s = s.slice(0, -1); hit = true; continue; }
      const cho = /([一二三四五六七八九十]|\d+)丁目$/.exec(s);
      if (cho) { tail.unshift(`${KANSUJI[cho[1]] || cho[1]}-chome`); s = s.slice(0, cho.index); hit = true; continue; }
      const k = keys.find(k => s.endsWith(k));
      // 「宮城」の城のように、1つの地名の一部なら訳さない
      if (k && (k.length > 1 || k === "駅" || k === "線" || k === s || s.at(-2) === "の" || tokenize(s).at(-1).surface_form === k)) { tail.unshift(words[k]); s = s.slice(0, -k.length); hit = true; if (s.length > 1) s = s.replace(/の$/, ""); }
    }
    if (tail.length && /^[おご]$/.test(s)) s = ""; // お城 → Castle
    if (tail[0] === "Century" && /^\d+$/.test(s)) { s += /1[123]$/.test(s) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[s.at(-1)] || "th"; }
    if (!s) return tail.join(" ");
    let head = read(s);
    // 寺・橋は名前の一部なので、読みを残して種類を添える
    const end = tokenize(s).at(-1);
    if (!tail.length && s.length > 1 && s.endsWith("寺")) head += " Temple";
    if (!tail.length && s.length > 1 && s.endsWith("橋") && !(end.surface_form === s && end.pos_detail_1 === "固有名詞")) head += " Bridge";
    return [head, ...tail].join(" ");
  };
  const out = name.normalize("NFKC").split(/([・/()])/).map(p => p === "・" || p === "/" ? " / " : p === "(" ? " (" : p === ")" ? ")" : segment(p)).join("").replace(/\s+/g, " ").trim();
  return bad || JA.test(out) ? "" : out;
}

// ---------- 公開データの読みがなを使った英語名（辞書は不要） ----------
const WORD_KANA = {
  駅前: "えきまえ", 駅: "えき", 空港: "くうこう", 港: "こう", バスターミナル: "ばすたーみなる", 車庫: "しゃこ", 営業所: "えいぎょうしょ", 東口: "ひがしぐち", 西口: "にしぐち", 南口: "みなみぐち", 北口: "きたぐち", 入口: "いりぐち", 正門: "せいもん", 登山口: "とざんぐち",
  県庁: "けんちょう", 市役所: "しやくしょ", 区役所: "くやくしょ", 町役場: "まちやくば|ちょうやくば", 村役場: "むらやくば", 役場: "やくば", 支所: "ししょ", 警察署: "けいさつしょ", 消防署: "しょうぼうしょ", 郵便局: "ゆうびんきょく", 公民館: "こうみんかん", 会館: "かいかん", ホール: "ほーる",
  病院: "びょういん", 医療センター: "いりょうせんたー", 医院: "いいん", 大学病院: "だいがくびょういん", 大学: "だいがく", 高等学校: "こうとうがっこう", 高校: "こうこう", 中学校: "ちゅうがっこう", 小学校: "しょうがっこう", 幼稚園: "ようちえん", 保育園: "ほいくえん", 学校: "がっこう", 学園: "がくえん",
  美術館: "びじゅつかん", 博物館: "はくぶつかん", 資料館: "しりょうかん", 記念館: "きねんかん", 図書館: "としょかん", 水族館: "すいぞくかん", 動物園: "どうぶつえん", 植物園: "しょくぶつえん", 体育館: "たいいくかん", 運動公園: "うんどうこうえん", プール: "ぷーる",
  城跡: "じょうあと|じょうせき|しろあと", 城: "じょう", 公園: "こうえん", 広場: "ひろば", 展望台: "てんぼうだい", 灯台: "とうだい", 神社: "じんじゃ", 大社: "たいしゃ", 神宮: "じんぐう", 温泉: "おんせん", スキー場: "すきーじょう", キャンプ場: "きゃんぷじょう", 海水浴場: "かいすいよくじょう", 海岸: "かいがん", 高原: "こうげん", 滝: "たき|だき", 岬: "みさき", 道の駅: "みちのえき",
  市場: "いちば|しじょう", 商店街: "しょうてんがい", ショッピングセンター: "しょっぴんぐせんたー", センター: "せんたー", ホテル: "ほてる", 工業団地: "こうぎょうだんち", 団地: "だんち", 住宅: "じゅうたく", 通り: "とおり|どおり", 交差点: "こうさてん", インター: "いんたー", トンネル: "とんねる",
  県立: "けんりつ", 市立: "しりつ", 市民: "しみん", 町立: "ちょうりつ", 国立: "こくりつ", 県営: "けんえい", 市営: "しえい", 総合: "そうごう", 中央: "ちゅうおう", 線: "せん", 循環: "じゅんかん", 市内: "しない",
};
const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
function englishFromKana(name, kana, isRoute) {
  const words = isRoute ? { ...EN_WORDS, ...EN_ROUTE } : EN_WORDS, keys = Object.keys(WORD_KANA).filter(k => words[k]).sort((a, b) => b.length - a.length);
  const split = s => s.normalize("NFKC").split(/[・/()\s]+/).filter(Boolean);
  const N = split(name), K = split(toHira(kana));
  const one = (n, k) => {
    const tail = [], ends = n;
    for (let hit = true; n && hit;) {
      hit = false;
      if (n.length > 1 && n.endsWith("前") && k.endsWith("まえ")) { n = n.slice(0, -1); k = k.slice(0, -2); hit = true; continue; }
      const cho = /([一二三四五六七八九十]|\d+)丁目$/.exec(n);
      if (cho) { tail.unshift(`${KANSUJI[cho[1]] || cho[1]}-chome`); n = n.slice(0, cho.index); k = k.replace(/(いっ|に|さん|よん|ご|ろく|なな|はっ|きゅう|じゅっ|じっ|\d+)?ちょうめ$/, ""); hit = true; continue; }
      // 「宮城（みやぎ）」のように読みが合わないものは、地名の一部とみなして訳さない
      const w = keys.find(w => n.endsWith(w) && WORD_KANA[w].split("|").some(y => k.endsWith(y)));
      if (w) { const y = WORD_KANA[w].split("|").find(y => k.endsWith(y)); tail.unshift(words[w]); n = n.slice(0, -w.length); k = k.slice(0, -y.length); hit = true; if (n.length > 1 && n.endsWith("の") && k.endsWith("の")) { n = n.slice(0, -1); k = k.slice(0, -1); } }
    }
    if (tail.length && /^[おご]$/.test(n)) n = k = "";
    if (!n) return tail.join(" ");
    const head = /^[\x21-\x7e]+$/.test(n) ? n : cap(kanaToRomaji(k));
    const kind = tail.length || ends.length < 2 ? "" : ends.endsWith("寺") && /[じら]$/.test(k) ? "Temple" : ends.endsWith("橋") && /[はば]し$/.test(k) ? "Bridge" : "";
    return [head, ...tail, kind].filter(Boolean).join(" ");
  };
  const out = N.length === K.length ? N.map((n, i) => one(n, K[i])).join(" / ") : cap(kanaToRomaji(K.join("")));
  return JA.test(out) ? "" : out;
}

// ---------- 読みの辞書（kuromoji）。初回だけ受信し、端末の中で動く ----------
const DICT = "https://cdn.jsdelivr.net/npm/@patdx/kuromoji@1.0.4/";
const DICT_SIZE = 17.8e6;
let tokenizing = null, received = 0, onDict = null; // onDict: 受信の進み具合（0〜100）を受け取る関数
const loadTokenizer = () => tokenizing ??= (async () => {
  const { TokenizerBuilder } = await import(DICT + "build/index.mjs");
  const loader = { async loadArrayBuffer(url) {
    const r = await fetch(DICT + "dict/" + url.split("/").at(-1));
    if (!r.ok) throw new Error("dict");
    const parts = [];
    for (const rd = r.body.getReader(); ;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value); received += value.length;
      onDict?.(Math.min(99, Math.round(received / DICT_SIZE * 100)));
    }
    const b = await new Blob(parts).arrayBuffer(), h = new Uint8Array(b, 0, 2);
    return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
  } };
  const t = await new TokenizerBuilder({ loader }).build();
  return s => t.tokenize(s);
})().catch(e => { tokenizing = null; received = 0; throw e; });
