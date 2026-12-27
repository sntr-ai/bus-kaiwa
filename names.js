"use strict";
// 停留所名とよみがなから英語表記を作る。施設名は英訳し、固有名詞はよみをローマ字にする。
// よみが正しければ英語表記も決まるので、使う人にはよみだけを確かめてもらう。

// 語: [よみ（複数は | で区切る）, 英語]。よみが合うときだけ訳す（「宮城（みやぎ）」の城は訳さない）
const WORDS = {
  駅前: ["えきまえ", "Station"], 駅: ["えき", "Station"], 空港: ["くうこう", "Airport"], 港: ["こう", "Port"], バスターミナル: ["ばすたーみなる", "Bus Terminal"], ターミナル: ["たーみなる", "Terminal"], バスセンター: ["ばすせんたー", "Bus Center"], フェリー乗り場: ["ふぇりーのりば", "Ferry Terminal"],
  車庫: ["しゃこ", "Bus Depot"], 営業所: ["えいぎょうしょ", "Bus Office"], 東口: ["ひがしぐち", "East Exit"], 西口: ["にしぐち", "West Exit"], 南口: ["みなみぐち", "South Exit"], 北口: ["きたぐち", "North Exit"], 中央口: ["ちゅうおうぐち", "Central Exit"], 入口: ["いりぐち", "Entrance"], 入り口: ["いりぐち", "Entrance"], 正門: ["せいもん", "Main Gate"], 登山口: ["とざんぐち", "Trailhead"],
  県庁: ["けんちょう", "Prefectural Office"], 市役所: ["しやくしょ", "City Hall"], 区役所: ["くやくしょ", "Ward Office"], 町役場: ["まちやくば|ちょうやくば", "Town Hall"], 村役場: ["むらやくば|そんやくば", "Village Office"], 役場: ["やくば", "Town Hall"], 支所: ["ししょ", "Branch Office"], 合同庁舎: ["ごうどうちょうしゃ", "Government Office"], 裁判所: ["さいばんしょ", "Courthouse"],
  警察署: ["けいさつしょ", "Police Station"], 消防署: ["しょうぼうしょ", "Fire Station"], 郵便局: ["ゆうびんきょく", "Post Office"], 銀行: ["ぎんこう", "Bank"], 公民館: ["こうみんかん", "Community Center"], 市民センター: ["しみんせんたー", "Community Center"], 保健所: ["ほけんじょ|ほけんしょ", "Health Center"], 文化会館: ["ぶんかかいかん", "Culture Hall"], 会館: ["かいかん", "Hall"], ホール: ["ほーる", "Hall"],
  市立病院: ["しりつびょういん", "City Hospital"], 市民病院: ["しみんびょういん", "City Hospital"], 県立病院: ["けんりつびょういん", "Prefectural Hospital"], 中央病院: ["ちゅうおうびょういん", "Central Hospital"], 総合病院: ["そうごうびょういん", "General Hospital"], 赤十字病院: ["せきじゅうじびょういん", "Red Cross Hospital"], 大学病院: ["だいがくびょういん", "University Hospital"], 大学附属病院: ["だいがくふぞくびょういん", "University Hospital"], 病院: ["びょういん", "Hospital"], 医療センター: ["いりょうせんたー", "Medical Center"], 医院: ["いいん", "Clinic"], 診療所: ["しんりょうじょ|しんりょうしょ", "Clinic"],
  工業大学: ["こうぎょうだいがく", "Institute of Technology"], 大学: ["だいがく", "University"], 市立工業高校: ["しりつこうぎょうこうこう", "City Technical High School"], 工業高校: ["こうぎょうこうこう", "Technical High School"], 高等学校: ["こうとうがっこう", "High School"], 高校: ["こうこう", "High School"], 中学校: ["ちゅうがっこう", "Junior High School"], 小学校: ["しょうがっこう", "Elementary School"], 幼稚園: ["ようちえん", "Kindergarten"], 保育園: ["ほいくえん", "Nursery School"], 学校: ["がっこう", "School"], 学園: ["がくえん", "School"],
  県立美術館: ["けんりつびじゅつかん", "Prefectural Museum of Art"], 美術館: ["びじゅつかん", "Art Museum"], 博物館: ["はくぶつかん", "Museum"], 資料館: ["しりょうかん", "Museum"], 記念館: ["きねんかん", "Memorial Museum"], 県立図書館: ["けんりつとしょかん", "Prefectural Library"], 市立図書館: ["しりつとしょかん", "City Library"], 図書館: ["としょかん", "Library"], 水族館: ["すいぞくかん", "Aquarium"], 動物園: ["どうぶつえん", "Zoo"], 植物園: ["しょくぶつえん", "Botanical Garden"], 遊園地: ["ゆうえんち", "Amusement Park"], 体育館: ["たいいくかん", "Gymnasium"], 競技場: ["きょうぎじょう", "Stadium"], 球場: ["きゅうじょう", "Baseball Stadium"], 運動公園: ["うんどうこうえん", "Sports Park"], プール: ["ぷーる", "Pool"],
  城址公園: ["じょうしこうえん", "Castle Ruins Park"], 城跡: ["じょうあと|じょうせき|しろあと", "Castle Ruins"], 城址: ["じょうし", "Castle Ruins"], 城: ["じょう|しろ", "Castle"], 公園: ["こうえん", "Park"], 緑地: ["りょくち", "Green Park"], 庭園: ["ていえん", "Garden"], 広場: ["ひろば", "Square"], 展望台: ["てんぼうだい", "Observation Deck"], 灯台: ["とうだい", "Lighthouse"],
  神社: ["じんじゃ", "Shrine"], 大社: ["たいしゃ", "Grand Shrine"], 神宮: ["じんぐう", "Shrine"], 温泉: ["おんせん", "Onsen"], スキー場: ["すきーじょう", "Ski Resort"], キャンプ場: ["きゃんぷじょう", "Campground"], 海水浴場: ["かいすいよくじょう", "Beach"], 海岸: ["かいがん", "Coast"], 渓谷: ["けいこく", "Gorge"], 高原: ["こうげん", "Highlands"], 滝: ["たき|だき", "Falls"], 岬: ["みさき", "Cape"], 道の駅: ["みちのえき", "Roadside Station"], 茶屋街: ["ちゃやがい", "Teahouse District"], 武家屋敷: ["ぶけやしき", "Samurai Residences"], 観光案内所: ["かんこうあんないじょ|かんこうあんないしょ", "Tourist Information Center"],
  市場: ["いちば|しじょう", "Market"], 商店街: ["しょうてんがい", "Shopping Street"], ショッピングセンター: ["しょっぴんぐせんたー", "Shopping Center"], センター: ["せんたー", "Center"], ホテル: ["ほてる", "Hotel"], 工業団地: ["こうぎょうだんち", "Industrial Park"], ニュータウン: ["にゅーたうん", "New Town"], ハイタウン: ["はいたうん", "High Town"], 通り: ["とおり|どおり", "Street"], 交差点: ["こうさてん", "Intersection"], インター: ["いんたー", "Interchange"], トンネル: ["とんねる", "Tunnel"], 中央公園: ["ちゅうおうこうえん", "Central Park"], 世紀: ["せいき", "Century"],
  // 地名の一部として読む語。公共交通の案内では訳さずに区切って書くことが多い
  住宅: ["じゅうたく", "Jutaku"], 団地: ["だんち", "Danchi"],
};
// 名前の終わりに付く字。ハイフンでつなぐ（Dewa-machi、Tentokuin-mae など）
const ENDS = { 町: "まち|ちょう", 前: "まえ", 口: "ぐち|くち", 東: "ひがし", 西: "にし", 南: "みなみ", 北: "きた" };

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
const kanaToRomaji = s => romaji(toKata(s).replace(/ノウエ/g, "ノ\u200bウエ").replace(/([オコソトノホモヨロゴゾドボポョ])ウ/g, "$1").replace(/([オコゴト])オ/g, "$1")
  .replace(/([ウクスツヌフムユルグズブプュ])ウ/g, "$1")).replace(/\u200b/g, "");
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const JA = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;
const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));

// ---------- 停留所名とよみ → 英語表記。作れないときは空文字 ----------
const KANSUJI = "一二三四五六七八九十", NUM_KANA = ["", "いっ|いち", "に", "さん", "よん|し", "ご", "ろく", "なな|しち", "はっ|はち", "きゅう|く", "じゅっ|じっ|じゅう"];
const chomeOf = s => /^\d+$/.test(s) ? +s : s.length === 2 ? 10 + KANSUJI.indexOf(s[1]) + 1 : KANSUJI.indexOf(s) + 1;
const cutEnd = (k, list) => { k = k.trimEnd(); const y = list.split("|").sort((a, b) => b.length - a.length).find(y => k.endsWith(y)); return y === undefined ? null : k.slice(0, k.length - y.length); };
const spell = k => k.split(/\s+/).filter(Boolean).map(x => cap(kanaToRomaji(x))).join(" ");
const WORD_KEYS = Object.keys(WORDS).sort((a, b) => b.length - a.length);
function englishFromKana(name, yomi) {
  const split = s => s.normalize("NFKC").split(/[・･/()]+/).map(x => x.trim()).filter(Boolean);
  const N = split(name.replace(/\s/g, "")), K = split(toHira(yomi || "")); // よみの空白は、英語表記の区切りになる
  if (!N.length || !K.length || /[^ぁ-ゖー\x20-\x7e]/.test(K.join(""))) return "";
  const one = (n, k) => {
    const tail = [];
    let end = ""; // ハイフンでつなぐ部分
    const put = w => { tail.unshift(w + end); end = ""; };
    for (let hit = true; n && hit;) {
      hit = false;
      const cho = /(十[一二三四五六七八九]|[一二三四五六七八九十]|\d+)丁目$/.exec(n);
      if (cho) {
        const c = chomeOf(cho[1]), rest = cutEnd(k, "ちょうめ") ?? k;
        k = cutEnd(rest, c > 10 ? NUM_KANA[c - 10] || "" : NUM_KANA[c] || String(c)) ?? cutEnd(rest, String(c)) ?? rest;
        if (c > 10) k = cutEnd(k, "じゅう") ?? k;
        n = n.slice(0, cho.index); put(`${c}-chome`); hit = true; continue;
      }
      const w = WORD_KEYS.find(w => n.endsWith(w) && cutEnd(k, WORDS[w][0]) !== null);
      if (w) {
        n = n.slice(0, -w.length); k = cutEnd(k, WORDS[w][0]);
        if (end === "-mae" && !/^(Jutaku|Danchi)$/.test(WORDS[w][1])) end = ""; // 市役所前 → City Hall
        put(WORDS[w][1]); hit = true;
        if (n.length > 1 && n.endsWith("の") && k.endsWith("の")) { n = n.slice(0, -1); k = k.slice(0, -1); }
        continue;
      }
      const e = n.at(-1), rest = ENDS[e] && n.length > 1 && !(end && "東西南北".includes(e)) ? cutEnd(k, ENDS[e]) : null;
      if (rest && (n.length > 2 || "町前口".includes(e))) { end = "-" + kanaToRomaji(k.slice(rest.length)) + end; n = n.slice(0, -1); k = rest; hit = true; }
    }
    if (tail.length && /^[おご]$/.test(n)) n = k = ""; // お城 → Castle
    if (tail[0] === "Century" && /^\d+$/.test(n)) n = k = n + (/1[123]$/.test(n) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n.at(-1)] || "th");
    if (!n) return tail.join(" ") + end;
    if (!k) return "";
    // 「JA加賀」「JR金沢」のような英字は、そのまま残して区切る
    const lead = /^[\x21-\x7e]+/.exec(n)?.[0] || "";
    const head = [lead, spell(k.startsWith(lead) ? k.slice(lead.length) : k)].filter(Boolean).join(" ");
    return [head + end, ...tail].join(" ");
  };
  const out = N.length === K.length ? N.map((n, i) => one(n, K[i])) : [spell(K.join(" "))];
  return out.some(x => !x || JA.test(x)) ? "" : out.join("・");
}

// 停留所名のよみ（ひらがな）を推測する。読めない字があれば空文字
function guessYomi(name, tokenize) {
  let bad = false;
  const read = p => tokenize(p).map((t, i, a) => {
    const s = t.surface_form;
    if (/^[\x21-\x7e]+$/.test(s)) return s;
    if (/^[ヶケヵ]$/.test(s)) return "が";
    if (/^[ぁ-ゖァ-ヺー]+$/.test(s)) return toHira(s);
    if (i && i === a.length - 1) { if (s === "下") return "した"; if (s === "前") return "まえ"; if (s === "口") return "ぐち"; if (s === "橋") return "ばし"; }
    if (!t.reading || t.reading === "*") { bad = true; return ""; }
    return toHira(t.reading);
  }).join("");
  const out = name.normalize("NFKC").split(/[・･/()\s]+/).filter(Boolean).map(read).join("・").replace(/いちちょうめ/g, "いっちょうめ");
  return bad ? "" : out;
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
