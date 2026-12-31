// 日本語の文に、改行してよい位置（文節の切れ目）の印を入れる。word-break: auto-phrase が効かない Safari のため
// 使う側の CSS は word-break: keep-all にし、印の所だけで折り返させる
const WRAP_RULES = [
  /(?<=[、。！？：・])(?=[^、。」）！？：・])/g,                      // 句読点のあと
  /(?<=[」）])(?=[^ぁ-ん、。」）！？：・])/g,                        // かっこのあと。助詞は前に付けたままにする
  /(?<=[ぁ-ん])(?<![おご])(?=[一-龠ァ-ヶA-Za-z0-9「（＋])/g,          // ひらがなのあとに、漢字・カタカナ・英数字が来る所
  /(?<=[ぁ-ん])(?=[おご][一-龠]|おつ|おすすめ)/g,                     // 「お客様」「おつかまり」の前
  /(?<=[ぁ-ん一-龠」])(?=ください|ありま|わからない|まとめ|そのまま|すぐに|なくても|もう一度|これから|これで|できま|やりとり|よく)/g,
  /(?<=クレジット)(?=カード)/g,                                      // 狭いボタンに入らない長い言葉
];
// 切れ目に見えるが、ひと続きの言葉
const WRAP_KEEP = /簡体字|行き先|[使頼]い方|頼み方|払い方|支払い方法|聞き取|貼り付|書き足|切り替え|受け取|乗り換え|降り口|乗り場|読み取|繰り返|見せ直|打ち直|並べ替え|もう一度/g;
const wrapJa = s => {
  const cut = new Set(), keep = [];
  for (const r of WRAP_RULES) for (const m of s.matchAll(r)) cut.add(m.index);
  for (const m of s.matchAll(WRAP_KEEP)) keep.push([m.index, m.index + m[0].length]);
  return [...cut].filter(i => i > 0 && i < s.length && !keep.some(([a, b]) => i > a && i < b)).sort((a, b) => a - b);
};
const wrapParts = s => { const at = [0, ...wrapJa(s), s.length]; return at.slice(1).map((e, i) => s.slice(at[i], e)); };
// 本文用。幅をいっぱいまで使うため、文節より細かく、単語の切れ目でも折り返せるようにする
// 単語の途中では切らず、文の最後の文節も分けない（「す。」だけの行を作らない）
const WRAP_WORD = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : null;
const WRAP_ONE = /[ァ-ヶー]+|[おご][一-龠]+|[A-Za-z0-9.,:/-]+[一-龠]?/g; // 切らないひと続き
const WRAP_AFTER_NOUN = /^(?:が|を|に|は|も|で|と|の|や|へ|から|まで|など|では|により|によって|について)$/; // 名詞のあとの助詞
const WRAP_TAIL = /^(?:だけ|ずつ|とき)$/; // 「ます」「です」の前では切らない
const wrapFine = s => {
  const parts = wrapParts(s);
  if (!WRAP_WORD || parts.length < 3) return parts;
  return parts.flatMap((x, n) => {
    if (n === parts.length - 1) return [x];
    const keep = [...x.matchAll(WRAP_ONE), ...x.matchAll(WRAP_KEEP)].map(m => [m.index, m.index + m[0].length]);
    const cut = [...WRAP_WORD.segment(x)].filter(({ segment: w, index: i }) => i > 0 && !/[「（]/.test(x[i - 1])
      && (/^[一-龠ァ-ヶA-Za-z0-9「]/.test(w) || WRAP_TAIL.test(w) || WRAP_AFTER_NOUN.test(w) && /[一-龠ァ-ヶーA-Za-z0-9」]/.test(x[i - 1]))
      && !keep.some(([a, b]) => i > a && i < b)).map(w => w.index);
    return [0, ...cut].map((a, i) => x.slice(a, cut[i]));
  });
};
const WRAP_NB = /[」）][ぁ-ん]/; // かっこの直後は印がなくても折れるので、助詞が続く所はまとめて包む

// HTMLの文にして返す（ページを作るとき用）
const wrapText = (s, fine) => (fine ? wrapFine : wrapParts)(s).map(x => WRAP_NB.test(x) ? x.replace(/\S+/, '<span class="nb">$&</span>') : x).join("<wbr>");
// 画面に出ている文に印を入れる（アプリ用）
const wrapDom = root => {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    const e = n.parentElement, parts = (e.closest("p, small") && !e.closest("b, button, h2") ? wrapFine : wrapParts)(n.data);
    if (parts.length < 2 && !WRAP_NB.test(n.data) || e.closest('svg, textarea, select, [lang="en"], [lang="zh-Hans"]')) continue;
    const box = document.createElement("span");
    parts.forEach((x, i) => {
      if (i) box.append(document.createElement("wbr"));
      if (!WRAP_NB.test(x)) return box.append(x);
      const nb = document.createElement("span"); nb.className = "nb"; nb.textContent = x; box.append(nb);
    });
    // 横並びの箱の中では、文が部品ごとに離れないように包んだまま入れる
    if (/flex|grid/.test(getComputedStyle(e).display)) n.replaceWith(box); else n.replaceWith(...box.childNodes);
  }
};
if (typeof module !== "undefined") module.exports = { wrapText, wrapParts, wrapFine };
