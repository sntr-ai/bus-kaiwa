"use strict";
// 中国語のピンイン入力。打ったローマ字を、端末内の辞書（pinyin-dict.txt）で漢字の候補に変える。外部には送信しない。
const Pinyin = (() => {
  let index = null, syllables = null, prefixes = null, loading = null;
  // 辞書は「読み<TAB>語・頻度（1文字）の繰り返し」。頭文字の並び（bei jing なら bj）ごとにまとめて、省略した打ち方でも引けるようにする
  function parse(text) {
    const idx = new Map(), syl = new Set(), pre = new Set();
    for (const line of text.split("\n")) {
      const [read, words] = line.split("\t"), s = read.split(" "), k = s.map(x => x[0]).join("");
      for (const x of s) if (!syl.has(x)) { syl.add(x); for (let i = 1; i < x.length; i++) pre.add(x.slice(0, i)); }
      (idx.get(k) || idx.set(k, []).get(k)).push([s, words]);
    }
    index = idx; syllables = syl; prefixes = pre;
  }
  const load = () => loading ??= fetch("pinyin-dict.txt").then(r => { if (!r.ok) throw new Error("dict"); return r.text(); }).then(parse).catch(e => { loading = null; throw e; });
  const INIT = /^(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])/;

  // 位置 at から始まる語。[語, 読み終わる位置, 点数, 省略の数]
  function wordsAt(s, at) {
    const out = [];
    const walk = (p, toks, cut) => {
      if (toks.length) {
        for (const [read, words] of index.get(toks.map(t => t[0][0]).join("")) || []) {
          if (!toks.every(([t, full], i) => full ? read[i] === t : read[i].startsWith(t))) continue;
          for (const m of words.matchAll(/([\u4e00-\u9fff]+)(.)/g)) out.push([m[1], p, (m[2].charCodeAt(0) - 48) / 4 - 17 - cut * 4, cut]);
        }
      }
      if (toks.length === 6 || p >= s.length) return;
      if (s[p] === "'") { if (toks.length) walk(p + 1, toks, cut); return; }
      const seen = new Set();
      for (let n = Math.min(6, s.length - p); n > 0; n--) {
        const t = s.slice(p, p + n);
        if (t.includes("'")) continue;
        if (syllables.has(t)) { seen.add(t); walk(p + n, [...toks, [t, true]], cut); }
        else if (p + n === s.length && prefixes.has(t)) { seen.add(t); walk(p + n, [...toks, [t, false]], cut + .5); } // 打ちかけの最後の音
      }
      const i = INIT.exec(s.slice(p))?.[0];
      if (i && !seen.has(i)) walk(p + i.length, [...toks, [i, false]], cut + 1);
    };
    walk(at, [], 0);
    return out;
  }
  // 候補。先頭は全体をつないだ文、続けて長く読める順・よく使う順の語。[文字, 使ったローマ字の数]
  function candidates(s) {
    if (!index || !s) return [];
    const n = s.length, best = Array(n + 1).fill(null), first = wordsAt(s, 0);
    best[0] = [0, ""];
    for (let p = 0; p < n; p++) {
      if (!best[p]) continue;
      if (s[p] === "'" && (!best[p + 1] || best[p + 1][0] < best[p][0])) best[p + 1] = best[p];
      for (const [w, e, sc] of p ? wordsAt(s, p) : first) { const v = best[p][0] + sc; if (!best[e] || v > best[e][0]) best[e] = [v, best[p][1] + w]; }
    }
    const list = first.sort((a, b) => (b[1] - b[3] * 1.2) - (a[1] - a[3] * 1.2) || b[2] - a[2]).map(([w, e]) => [w, e]);
    if (best[n]) list.unshift([best[n][1], n]);
    const seen = new Set();
    return list.filter(([w]) => w && !seen.has(w) && seen.add(w)).slice(0, 80);
  }
  return { load, candidates, ready: () => !!index, parse };
})();
