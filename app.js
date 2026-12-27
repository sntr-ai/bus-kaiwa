"use strict";
const $app = document.getElementById("app");
const LANGS = { en: { tag: "en", voice: "en-US", tr: "en", g: "en", name: "English" },
                zh: { tag: "zh-Hans", voice: "zh-CN", tr: "zh", g: "zh-CN", name: "中文" } };

// ---------- 状態 ----------
let imported = [];
try { imported = JSON.parse(localStorage.getItem("bus-kaiwa-companies") || "[]"); } catch {}
const companies = () => [SAMPLE, ...imported];
let conf = { company: SAMPLE.id, route: "", pat: 0, ic: false, no: {}, fav: [], duty: "", recent: [] };
try { conf = { ...conf, ...JSON.parse(localStorage.getItem("bus-kaiwa") || "{}") }; } catch {}
const company = () => companies().find(c => c.id === conf.company) || SAMPLE;
const routes = () => company().routes;
if (company() === SAMPLE) conf.company = SAMPLE.id;
if (conf.reverse) { conf.pat = 1; delete conf.reverse; } // 以前の保存形式
if (conf.route !== "free" && !routes().some(r => r.id === conf.route)) conf.route = routes()[0].id;
const saveConf = () => { try { localStorage.setItem("bus-kaiwa", JSON.stringify(conf)); } catch {} };

const newTrip = () => ({ board: null, alight: null, ticket: null, adult: null, child: 0 });
// 乗務日。深夜便の途中で切り替わらないよう、午前3時で日付を変える
const today = () => new Date(Date.now() - 3 * 36e5).toLocaleDateString("sv");
const onDuty = () => conf.duty === today();
const root = () => onDuty() ? "home" : "duty";
const tripEmpty = () => trip.board === null && trip.alight === null && trip.ticket === null && trip.adult === null;

let lang = "both";
let trip = newTrip();
let view = { name: root() };

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const langs = () => lang === "both" ? ["en", "zh"] : [lang];
// 路線を登録せずに使うとき。停留所の代わりに整理券の番号を聞く
const FREE = { id: "free", ja: "路線の登録なし", en: "", zh: "", stops: [] };
const crewRoute = () => conf.route === "free" ? FREE : routes().find(r => r.id === conf.route);
// 路線の停留所は、片道の一覧（折り返しは逆順）か、公開データの系統ごとの一覧（番号で持つ）のどちらか
const dirCount = r => r.pats ? r.pats.length : 2;
const dirStops = (r, d) => r.pats ? (r.pats[d] || r.pats[0]).map(i => { const [ja, en, zh] = company().table[i]; return { ja, en, zh }; }) : d ? [...r.stops].reverse() : r.stops;
const stops = () => dirStops(crewRoute(), conf.pat);
// 路線にあるすべての停留所（同じ名前は1つ）
const stopList2 = (r, c) => r.pats ? [...new Set(r.pats.flat())].map(i => c.table[i]) : r.stops;
const stopList = r => {
  const seen = new Map();
  if (r.pats) for (const i of new Set(r.pats.flat())) { const [ja, en, zh] = company().table[i]; seen.set(ja, { ja, en, zh }); }
  else for (const x of r.stops) if (!seen.has(x.ja)) seen.set(x.ja, x);
  return [...seen.values()];
};
const usable = p => conf.route !== "free" || !["board", "alight"].includes(p.type);
// 路線番号。乗務員が入れた番号を優先し、なければ登録データの番号
const noOf = r => conf.no[r.id] ?? r.no ?? "";
const routeName = r => (noOf(r) ? noOf(r) + "　" : "") + r.ja;
const phrase = id => {
  const p = PHRASES.find(x => x.id === id);
  return p.accepted && conf.ic ? { ...p, ...p.accepted, next: [] } : p;
};
const yen = n => Number(n).toLocaleString("ja-JP");
const tr = o => `<span class="two">${langs().map(l => `<span lang="${LANGS[l].tag}">${esc(o[l])}</span>`).join("")}</span>`;
const inline = o => langs().map(l => `<span lang="${LANGS[l].tag}">${esc(o[l])}</span>`).join(" / ");

// 計算機。式は「280×2＋140×1」の形で持ち、×を先に計算する
const calc = expr => expr.replace(/[×＋]$/, "").split("＋").reduce((sum, t) => sum + t.split("×").reduce((a, b) => a * b, 1), 0);
const showExpr = expr => expr.replace(/\d+/g, yen).replace(/[×＋]/g, " $& ");

// ---------- 画面の部品 ----------
const ICON = {
  mic: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
};
const seg = labels => `<div class="seg" role="group" aria-label="お客様の言語">${["both", "en", "zh"].map(l =>
  `<button data-act="lang" data-v="${l}" aria-pressed="${lang === l}">${labels[l]}</button>`).join("")}</div>`;
const back = `<button class="btn small" data-act="home">戻る</button>`;
const crewBar = title => `<header class="bar"><h1 tabindex="-1">${title}</h1>${back}</header>`;
const PAD = { id: "pad", group: "tell", label: "運賃を 計算して伝える" };
const item = id => id === "pad" ? PAD : phrase(id);
const label = id => item(id).label.split(" ").map(w => `<span>${esc(w)}</span>`).join("");
const tile = id => `<button class="tile ${item(id).group}" data-act="${id === "pad" ? "pad" : "show"}" data-v="${id}">${label(id)}</button>`;

const tells = more => PHRASES.filter(p => p.group === "tell" && !p.more === !more).map(p => tile(p.id)).join("");
let moreOpen = false;
const norm = s => s.normalize("NFKC").toLowerCase().replace(/\s/g, "");
const favs = () => conf.fav.filter(id => id === "pad" || PHRASES.some(p => p.id === id && usable(p)));

function tripCard() {
  if (tripEmpty()) return "";
  const s = stops(), rows = [["整理券", trip.ticket !== null && (trip.ticket ? trip.ticket + "番" : "なし")], ["乗車", trip.board !== null && s[trip.board].ja],
    ["降車", trip.alight !== null && s[trip.alight].ja], ["人数", trip.adult !== null && `大人${trip.adult}人・子ども${trip.child}人`]];
  return `<section class="trip"><h2>今回のお客様</h2><dl>${rows.map(([k, v]) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "").join("")}</dl>
    <button class="btn main wide" data-act="pad">運賃を計算する</button>
    <button class="btn wide" data-act="reset">次のお客様へ（消去）</button></section>`;
}

// お客様に見せる画面。q は { ja, en, zh }
function pax(q, body) {
  view.shown = q;
  return `<div class="pax"><section class="panel"><div class="top">${back}${seg({ both: "EN+中", en: "English", zh: "中文" })}</div>
    <div class="q" tabindex="-1">${langs().filter(l => q[l]).map(l => `<div><p lang="${LANGS[l].tag}">${esc(q[l])}</p></div>`).join("")}</div>
    <p class="jp">${esc(q.ja)}</p></section><section class="body">${body}</section></div>`;
}
const otherBtn = () => `<button class="opt plain" data-act="talk">${tr(UI.other)}</button>`;
const ackBtns = () => `<button class="opt go" data-act="ack" data-v="ok">${tr(UI.ok)}</button>
  <button class="opt plain" data-act="ack" data-v="notOk">${tr(UI.notOk)}</button>${otherBtn()}`;

// ---------- 画面 ----------
const VIEWS = {
  home: () => `<div class="crew"><header class="bar"><h1 tabindex="-1"><small>${company() === SAMPLE ? "" : `${esc(company().name)}　`}${esc(routeName(crewRoute()))}</small>${conf.route === "free" ? "乗務中" : `${esc(stops().at(-1).ja)} 行き`}</h1>
      <button class="btn small" data-act="duty">路線を変える</button></header>
    <section><h2>お客様の言語</h2>${seg({ both: "両方", en: "英語", zh: "中国語" })}</section>
    ${tripCard()}
    <section><div class="row"><h2>よく使う</h2>${favs().length ? `<button class="btn small" data-act="favEdit">選び直す</button>` : ""}</div>
      ${favs().length ? `<div class="tiles">${favs().map(tile).join("")}</div>` : `<button class="btn wide" data-act="favEdit">よく使う質問を登録する</button>`}</section>
    <section><h2>聞く</h2><div class="tiles">${PHRASES.filter(p => p.group === "ask" && usable(p)).map(p => tile(p.id)).join("")}</div></section>
    <section><h2>伝える</h2><div class="tiles">${tile("pad")}${tells(false)}</div>
      <details ${moreOpen ? "open" : ""}><summary>ほかの案内</summary><div class="tiles">${tells(true)}</div></details></section>
    <button class="btn wide" data-act="crewTalk">${ICON.mic}自由に話す・入力する</button>
    <p class="note">必ず停車中に操作してください。${company() === SAMPLE && conf.route !== "free" ? "いまの路線・停留所は架空の見本です。" : ""}</p></div>`,

  duty: () => {
    const c = company(), rs = c.routes;
    const card = r => {
      const n = dirCount(r), all = Array.from({ length: n }, (_, d) => dirStops(r, d));
      const to = all.map(s => s[0].ja === s.at(-1).ja && s.length > 2 ? `${s[1].ja} 方面` : `${s.at(-1).ja} 行き`);
      // 同じ行き先が複数あるときは、始発や経由地で見分ける
      const btns = all.map((s, d) => {
        const same = all.filter((_, x) => x !== d && to[x] === to[d]);
        const from = same.length && `${s[0].ja} 発`, still = same.filter(x => x[0].ja === s[0].ja);
        const via = still.length && s.find(x => !still.some(o => o.some(y => y.ja === x.ja)));
        const sub = [from, still.length && (via ? `${via.ja} 経由` : `${s.length}停留所`)].filter(Boolean).join("・");
        return `<button class="btn" data-act="start" data-v="${esc(r.id)}" data-pat="${d}"><span>${esc(to[d])}${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
      });
      return `<li class="trip" data-find="${esc(norm([noOf(r), r.ja, ...stopList(r).map(x => x.ja)].join(" ")))}"><div class="row"><h2>${noOf(r) ? `<b class="no">${esc(noOf(r))}</b>` : ""}${esc(r.ja)}</h2>${view.noEdit === r.id ? "" : `<button class="link" data-act="noEdit" data-v="${esc(r.id)}">${noOf(r) ? "番号を直す" : "番号を入れる"}</button>`}</div>
        ${view.noEdit === r.id ? `<form class="noform" data-id="${esc(r.id)}"><label>路線番号<input name="no" value="${esc(noOf(r))}" maxlength="8" autocomplete="off"></label><button class="btn main">決定</button></form>` : ""}
        <div class="dirs">${btns.slice(0, 4).join("")}</div>${n > 4 ? `<details><summary>ほかの行き先（${n - 4}）</summary><div class="dirs">${btns.slice(4).join("")}</div></details>` : ""}</li>`;
    };
    const recent = rs.length > 5 ? conf.recent.map(id => rs.find(r => r.id === id)).filter(Boolean) : [];
    return `<div class="crew"><header class="bar"><h1 tabindex="-1"><small>${esc(c.name)}</small>乗務する路線を選ぶ</h1>${onDuty() ? back : ""}</header>
    ${c === SAMPLE ? `<section class="trip"><h2>はじめに、どちらかを選んでください</h2>
      <button class="btn main wide" data-act="feeds">バス会社をさがす</button><p class="note">路線を公開している会社なら、選ぶだけで全路線が入ります。</p>
      <button class="btn wide" data-act="free">路線を登録せずに始める</button><p class="note">整理券の番号を聞き、運賃表示を見て計算します。停留所の一覧は出ません。</p>
      <details><summary>ほかの入れ方</summary><div class="stack"><button class="btn wide" data-act="importer">Excelを読み込む</button><button class="btn wide" data-act="shot">スクショから入れる</button></div></details></section>
      <h2>見本の路線でためす</h2>` : c.to && c.to < today() ? `<section class="trip error"><p>この路線データは${esc(fmtDay(c.to))}で期限が切れています。</p><button class="btn main wide" data-act="feedUpdate">新しいデータを受け取る</button></section>` : ""}
    ${rs.length > 5 ? `<label>路線番号・路線名・停留所名でさがす<input type="search" id="find" autocomplete="off"></label>` : ""}
    ${recent.length ? `<section id="recent"><h2>最近乗務した路線</h2><ul class="routes">${recent.map(card).join("")}</ul></section>` : ""}
    <section>${recent.length ? "<h2>すべての路線</h2>" : ""}<ul class="routes" id="routes">${rs.map(card).join("")}</ul><p id="none" hidden>見つかりません。別の言葉でさがしてください。</p></section>
    ${onDuty() ? `<button class="btn wide" data-act="endDuty">今日の乗務を終える</button>` : ""}
    ${c === SAMPLE ? "" : `<button class="btn wide" data-act="free">路線を選ばずに始める</button>`}
    <button class="btn wide" data-act="setup">設定</button>
    <p class="note">${c === SAMPLE ? "いまの路線・停留所は架空の見本です。" : `${c.savedAt ? `路線データ：${esc(c.savedAt)}に読み込み` : ""}${c.license ? `<br>出典：${esc(c.org)}「${esc(c.feed)}」（${esc(c.license)}、<a href="https://gtfs-data.jp/" target="_blank" rel="noopener noreferrer">GTFSデータリポジトリ</a>）を加工して使用。有効期限：${esc(fmtDay(c.to))}` : ""}`}</p></div>`;
  },

  setup: () => { const c = company(); return `<div class="crew">${crewBar("設定")}
    <label>バス会社<select data-ch="company">${companies().map(x => `<option value="${esc(x.id)}" ${x === c ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
    ${c === SAMPLE ? "" : `<button class="btn wide" data-act="delCompany">${view.del ? "本当に削除する" : "この会社をこのスマホから削除"}</button>`}
    <section class="trip"><h2>路線を入れる</h2>
      ${c.key ? `<button class="btn wide" data-act="feedUpdate">この会社のデータを新しくする</button>` : ""}
      <button class="btn main wide" data-act="feeds">バス会社をさがす</button>
      <button class="btn wide" data-act="importer">Excelで全路線を入れる</button>
      <button class="btn wide" data-act="shot">スクショから1路線ずつ入れる</button></section>
    ${c === SAMPLE ? "" : `<button class="btn wide" data-act="names">停留所の英語名を確認・直す</button>`}
    <label>Suica・ICOCAなどのICカード<select data-ch="ic"><option value="">使えない</option><option value="1" ${conf.ic ? "selected" : ""}>使える</option></select></label>
    <button class="btn main wide" data-act="home">これで決定</button></div>`; },

  favEdit: () => `<div class="crew">${crewBar("よく使う質問を選ぶ")}<p>押すと登録、もう一度押すと外れます。登録した順に一覧の上に並びます。</p>
    <div class="stack">${["pad", ...PHRASES.map(p => p.id)].sort((a, b) => (item(a).group === "tell") - (item(b).group === "tell")).map(id => { const n = conf.fav.indexOf(id) + 1;
      return `<button class="fav" data-act="fav" data-v="${id}" aria-pressed="${!!n}"><b>${n || ""}</b><span>${label(id)}</span><small>${n ? "登録中" : "登録する"}</small></button>`; }).join("")}</div>
    <button class="btn main wide" data-act="home">これで決定</button></div>`,

  importer: () => {
    const p = view.parsed, bad = p?.errors.length;
    const list = a => `<ul>${a.slice(0, 20).map(x => `<li>${esc(x)}</li>`).join("")}${a.length > 20 ? `<li>ほか${a.length - 20}件</li>` : ""}</ul>`;
    return `<div class="crew">${crewBar("バス会社の路線を登録")}
    ${p && !bad ? `<section class="trip"><h2>この内容で登録しますか</h2><p><strong>${esc(p.company.name)}</strong>　${p.company.routes.length}路線　ICカード${p.company.ic ? "使える" : "使えない"}</p>
      <ul>${p.company.routes.map(r => `<li>${r.no ? `${esc(r.no)}　` : ""}${esc(r.ja)}：${stopList2(r, p.company).length}停留所</li>`).join("")}</ul>
      ${p.warns.length ? `<div><strong>確認してください</strong>${list(p.warns)}</div>` : ""}
      ${imported.some(c => c.id === p.company.id) ? `<p><strong>登録済みの同じ会社のデータを置き換えます。スクショから足した路線もなくなります。</strong></p>` : ""}
      <button class="btn main wide" data-act="saveCompany">この内容で登録する</button></section>` : ""}
    ${bad ? `<section class="trip error"><h2>登録できませんでした</h2><p>次のところを直して、もう一度選んでください。</p>${list(p.errors)}</section>` : ""}
    <section class="trip"><h2>${p ? "別のファイルを選ぶ" : "乗務員の方：配られたファイルを選ぶ"}</h2>
      <label>Excelファイル（.xlsx）か、公開データ（GTFSの.zip）<input type="file" data-ch="file" accept=".xlsx,.zip,application/zip,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <p class="note">ファイルはこの端末の中だけで読み取り、外部には送信しません。</p></section>
    ${!p ? `<section class="trip"><h2>本部の方：路線の表を作る</h2><p>全路線の番号と停留所を、1つのExcelにまとめて書きます。このページで読み込んで間違いがないか確かめてから、乗務員に配ってください。</p>
      <a class="btn wide" href="template.xlsx" download="路線登録ひな形.xlsx">Excelのひな形を受け取る</a></section>` : ""}</div>`;
  },

  feeds: () => `<div class="crew">${crewBar("バス会社をさがす")}
    <label>都道府県<select id="feedpref"><option value="">すべて</option>${PREFS.map((p, i) => `<option value="${i + 1}" ${conf.pref == i + 1 ? "selected" : ""}>${p}</option>`).join("")}</select></label>
    <label>会社名・バスの名前<input type="search" id="feedq" autocomplete="off"></label>
    <p id="feedstat" role="status">一覧を受信しています。</p>
    <ul class="routes" id="feedlist"></ul>
    <p class="note">会社や自治体が公開しているデータの一覧です。載っていない会社は、Excelかスクショで入れるか、路線を登録せずにお使いください。</p></div>`,

  // 英語名の確認。空欄は自動で作った名前で埋め、乗務員が直せる
  names: () => {
    const r = routes().find(x => x.id === view.rid);
    const row = (o, k) => `<label class="name"><span>${esc(o.ja)}</span><input data-name="${esc(k)}" value="${esc(noEn(o) ? "" : o.en)}" lang="en" maxlength="80" autocomplete="off" autocapitalize="words"></label>`;
    return `<div class="crew">${crewBar("お客様に見せる英語名")}
    <p>駅や城などは英語に訳し、地名は読みをローマ字にしています。<strong>読み方の間違いがないか確かめてください。</strong>ひらがなで入れるとローマ字に変わります。</p>
    ${view.first ? "" : `<label>路線<select data-ch="nameRoute">${routes().map(x => `<option value="${esc(x.id)}" ${x === r ? "selected" : ""}>${esc(routeName(x))}</option>`).join("")}</select></label>`}
    <p id="namestat" role="status"></p>
    <form class="trip" id="nameform"><h2>路線名</h2>${row(r, "@route")}<h2>停留所</h2>${stopList(r).map(s => row(s, s.ja)).join("")}
      <button class="btn main wide">この英語名で決定</button></form>
    <p class="note">バス会社の公式の英語名ではありません。公式の表記がわかるときは、そちらに直してください。</p></div>`;
  },

  // 路線図などのスクショから停留所名を読み取り、1路線ずつ足す
  shot: () => `<div class="crew">${crewBar("スクショから路線を入れる")}
    <section class="trip"><h2>1. スクショを選ぶ</h2><div class="caution"><strong>うまく読み取るために</strong><ul>
        <li>写真アプリで、<strong>停留所名の部分だけに切り取って</strong>から選んでください。時計・ボタン・広告なども文字として取り込まれます。</li>
        <li><strong>時刻表は避けてください。</strong>停留所名が略されていることがあります。路線図や停留所の一覧が向いています。</li></ul></div>
      <label>スクショ・写真<input type="file" data-ch="shots" accept="image/*" multiple></label>
      <p id="ocr" role="status">${esc(view.status || "")}</p>
      <p class="note">画像はこの端末の中だけで読み取り、外部には送信しません。初回は読み取り用の部品を受信するため、時間がかかります。</p></section>
    <form class="trip" id="shotform"><h2>2. 間違いを直して登録する</h2>
      <label>会社名<input name="name" required maxlength="40" value="${esc(company() === SAMPLE ? "" : company().name)}"></label>
      <label>路線番号（なければ空欄）<input name="no" maxlength="8" autocomplete="off"></label>
      <label>路線名<input name="ja" required maxlength="40" autocomplete="off"></label>
      <h2>停留所（始発から順に）</h2><div id="lines" class="stack"></div><button type="button" class="btn wide" data-act="lineAdd">停留所を1つ足す</button>
      <p class="note">停留所でなさそうな行は、はじめから消してあります。残すときは「戻す」を押してください。略称は正式な名前に直してください。英語名は次の画面で自動で作ります。</p>
      <button class="btn main wide">この路線を登録する</button></form>
    <div class="stack" id="shots"></div></div>`,

  show: () => {
    const p = phrase(view.id);
    if (p.type === "tell") return pax(p, ackBtns());
    if (p.type === "choice") return pax(p, p.options.map((o, i) =>
      `<button class="opt ${o.urgent ? "urgent" : ""}" data-act="choose" data-v="${i}">${tr(o)}</button>`).join("") + otherBtn());
    if (p.type === "people") {
      const n = view.n ??= { adult: trip.adult ?? 1, child: trip.child };
      return pax(p, ["adult", "child"].map(k => `<div class="count"><span class="two">${langs().map(l =>
        `<span lang="${LANGS[l].tag}">${UI[k][l]} <small>${UI[k][l === "en" ? "noteEn" : "noteZh"]}</small></span>`).join("")}</span>
        <button data-act="count" data-k="${k}" data-v="-1" aria-label="${UI[k].en} −1" ${n[k] < 1 ? "disabled" : ""}>−</button><output>${n[k]}</output>
        <button data-act="count" data-k="${k}" data-v="1" aria-label="${UI[k].en} +1" ${n[k] > 98 ? "disabled" : ""}>＋</button></div>`).join("") +
        `<button class="opt go" data-act="people" ${n.adult + n.child ? "" : "disabled"}>${tr(UI.done)}</button>${otherBtn()}`);
    }
    if (p.type === "ticket") return pax(p, `<output class="num" aria-live="polite">${esc(view.num || "") || "&nbsp;"}</output>
      <div class="pad3">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0"].map(k => `<button class="btn" data-act="num" data-v="${k}" ${k === "⌫" ? 'aria-label="Delete"' : ""}>${k}</button>`).join("")}</div>
      <button class="opt go" data-act="ticket" ${view.num ? "" : "disabled"}>${tr(UI.done)}</button><button class="opt plain" data-act="noTicket">${tr(UI.noTicket)}</button>${otherBtn()}`);
    // 停留所の一覧
    const from = p.type === "alight" ? (trip.board ?? 0) + 1 : 0;
    const to = p.type === "board" ? stops().length - 2 : stops().length - 1;
    return pax(p, `<ul class="stops">${stops().map((s, i) => i < from || i > to ? "" : `<li><button data-act="stop" data-v="${i}"><span class="two">${langs().map(l =>
        `<span lang="${LANGS[l].tag}">${esc(s[l])}</span>`).join("")}</span><small lang="ja">${esc(s.ja)}</small></button></li>`).join("")}</ul>
      <button class="opt plain" data-act="ack" data-v="dontKnow">${tr(UI.dontKnow)}</button>${otherBtn()}`);
  },

  // お客様の回答を乗務員に日本語で見せる
  result: () => `<div class="crew">${crewBar("お客様の回答")}
    <div class="answer ${view.urgent ? "urgent" : ""}"><p>${esc(view.q)}</p><h1>${esc(view.text)}</h1></div>
    ${view.src ? `<p class="note">原文：<span lang="${LANGS[view.srcLang].tag}">${esc(view.src)}</span></p>` : ""}
    ${view.google ? `<a class="btn main wide" target="_blank" rel="noopener noreferrer" href="${esc(view.google)}">Google翻訳で開く</a>` : ""}
    ${view.next?.length ? `<section class="stack"><h2 style="margin:0">次の操作</h2>${view.next.map(id =>
      `<button class="btn ${trip.adult === null ? "main" : ""} wide" data-act="show" data-v="${id}">${esc(phrase(id).label)}</button>`).join("")}</section>` : ""}
    ${tripCard()}
    ${view.from ? `<button class="btn wide" data-act="show" data-v="${view.from}">もう一度見せる</button>` : ""}</div>`,

  pad: () => {
    const e = view.expr, known = trip.adult !== null, total = calc(e);
    const memo = (k, ja) => view.edit ? `<div class="step"><b>${ja}</b><button class="btn" data-act="memo" data-k="${k}" data-v="-1" aria-label="${ja}を減らす" ${trip[k] ? "" : "disabled"}>−</button><output>${trip[k]}</output><button class="btn" data-act="memo" data-k="${k}" data-v="1" aria-label="${ja}を増やす">＋</button></div>`
      : `<button class="btn" data-act="times" data-v="${trip[k]}" ${trip[k] && /\d$/.test(e) && !view.closed ? "" : "disabled"}><b>${ja} ${trip[k]}人</b><small>押すと ×${trip[k]}</small></button>`;
    const k = (v, cls = "") => `<button class="btn ${cls}" data-act="key" data-v="${v}">${v}</button>`;
    return `<div class="crew">${crewBar("運賃を計算する")}
    <section class="memo"><div class="row"><h2>人数メモ</h2><button class="link" data-act="memoEdit">${view.edit ? "決定" : known ? "人数を直す" : "人数を入れる"}</button></div>
      ${known || view.edit ? `<div class="memos ${view.edit ? "edit" : ""}">${memo("adult", "大人")}${memo("child", "子ども")}</div>` : `<p class="note">まだ聞いていません</p>`}</section>
    <div class="amount" aria-live="polite"><small>${e ? showExpr(e) : "運賃表示の金額を入れてください"}</small>${yen(total)}円</div>
    <div class="pad">${["7", "8", "9"].map(x => k(x)).join("")}${k("消す", "op")}${["4", "5", "6"].map(x => k(x)).join("")}${k("×", "op")}${["1", "2", "3"].map(x => k(x)).join("")}${k("＋", "op")}${k("0")}${k("00")}${k("全部消す", "op span")}</div>
    <button class="btn main wide" data-act="fare" ${total > 0 && total < 1e6 ? "" : "disabled"}>お客様に見せる</button></div>`;
  },

  fare: () => {
    const who = trip.adult === null ? "" : ["adult", "child"].filter(k => trip[k]).map(k => `${inline(UI[k])} ${trip[k]}`).join("　");
    return pax(UI.total, `<div class="yen">¥${yen(calc(view.expr))}</div>
      ${who ? `<div class="break">${who}</div>` : ""}${/[×＋]\d/.test(view.expr) ? `<div class="break">${showExpr(view.expr.replace(/[×＋]$/, ""))}</div>` : ""}
      <div class="break"><strong>${tr(conf.ic ? UI.cashIc : UI.cash)}</strong></div>
      <button class="btn wide" data-act="padBack" lang="ja">金額を直す</button>${ackBtns()}`);
  },

  talk: () => pax(UI.talkQ, `${langs().map(l => `<button class="btn mic wide" data-act="mic" data-v="${l}" lang="${LANGS[l].tag}">${ICON.mic}<span>${LANGS[l].name}</span></button>`).join("")}
    <label><span>${inline(UI.typeHere)}</span><textarea id="text" maxlength="500">${esc(view.text || "")}</textarea></label>
    <button class="opt go" data-act="sendTalk">${tr(UI.send)}</button>`),

  crewTalk: () => `<div class="crew">${crewBar("自由に話す・入力する")}
    <button class="btn mic wide" data-act="mic" data-v="ja">${ICON.mic}<span>日本語で話す</span></button>
    <label>伝えたいこと<textarea id="text" maxlength="500">${esc(view.text || "")}</textarea></label>
    <button class="btn main wide" data-act="sendCrew">翻訳してお客様に見せる</button>
    <p class="note" id="trnote">${"Translator" in self ? "初回は翻訳データの準備に時間がかかります。" : "この端末のブラウザは自動翻訳に対応していません。Google翻訳を開いて訳します。"}</p>
    <div class="stack" id="glinks"></div></div>`,

  custom: () => pax(view.q, ackBtns()),
  busy: () => `<div class="crew">${crewBar("翻訳しています")}<div class="answer"><h1 id="prog">お待ちください</h1></div>
    <p>原文：${esc(view.src)}</p>${view.links.map(([n, u]) => `<a class="btn wide" target="_blank" rel="noopener noreferrer" href="${esc(u)}">待たずにGoogle翻訳で開く${n}</a>`).join("")}</div>`,
};

function render(keep) {
  const y = scrollY;
  $app.innerHTML = VIEWS[view.name]();
  scrollTo(0, keep ? y : 0);
  if (!keep) $app.querySelector("[tabindex='-1']")?.focus({ preventScroll: true });
}
function go(name, props = {}) {
  stopMic();
  if (name !== root() && !history.state?.sub) history.pushState({ sub: 1 }, "");
  view = { name, ...props };
  render();
}
// 端末の「戻る」でもアプリを閉じず一覧へ戻す
addEventListener("popstate", () => go(root()));
const goHome = () => history.state?.sub ? history.back() : go(root());

let toastT;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.textContent = "", 5000);
}

// ---------- 音声入力 ----------
let rec = null;
function stopMic() { if (rec) { const r = rec; rec = null; r.onend = r.onresult = r.onerror = null; r.abort(); } }
function mic(l, btn) {
  const span = btn.querySelector("span");
  if (rec) return rec.stop();
  const SR = self.SpeechRecognition || self.webkitSpeechRecognition;
  const fail = () => toast(l === "ja" ? "聞き取れませんでした。もう一度話すか、入力してください" : UI.micFail[l]);
  if (!SR) return toast(l === "ja" ? "この端末は音声入力に対応していません。入力してください" : { en: "Voice input is not available. Please type.", zh: "无法使用语音输入，请打字。" }[l]);
  // 翻訳データの準備はタップ直後にしか始められないため、ここで先に始める
  (l === "ja" ? langs().map(t => ["ja", t]) : [[l, "ja"]]).forEach(([a, b]) => translator(a, b)?.catch(() => {}));
  const r = rec = new SR(), old = span.textContent;
  r.lang = l === "ja" ? "ja-JP" : LANGS[l].voice; r.interimResults = true;
  if (l !== "ja") view.srcLang = l;
  btn.classList.add("on"); span.textContent = l === "ja" ? "聞いています（押すと終了）" : UI.listening[l];
  r.onresult = e => { const t = document.getElementById("text"); if (t) t.value = view.text = [...e.results].map(x => x[0].transcript).join(""); };
  r.onerror = e => { if (e.error !== "aborted") fail(); };
  r.onend = () => { rec = null; btn.classList.remove("on"); span.textContent = old; };
  try { r.start(); } catch { r.onend(); fail(); }
}

// ---------- 自由文の翻訳（ブラウザ内蔵の翻訳機能。無ければGoogle翻訳を開く） ----------
const code = l => l === "ja" ? "ja" : LANGS[l].tr;
const pool = {};
function translator(from, to) {
  if (!("Translator" in self)) return null;
  const k = from + to;
  return pool[k] ??= Translator.create({ sourceLanguage: code(from), targetLanguage: code(to), monitor(m) {
    m.addEventListener("downloadprogress", e => { const p = document.getElementById("prog"); if (p && e.loaded < 1) p.textContent = `翻訳データを準備中 ${Math.round(e.loaded * 100)}%`; });
  } }).catch(e => { delete pool[k]; throw e; });
}
async function translate(text, from, to) {
  const t = translator(from, to);
  if (!t) throw new Error("unsupported");
  const limit = new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 20000));
  return Promise.race([t.then(x => x.translate(text)), limit]);
}
const gUrl = (text, from, to) => `https://translate.google.com/?op=translate&sl=${from === "ja" ? "ja" : LANGS[from].g}&tl=${to === "ja" ? "ja" : LANGS[to].g}&text=${encodeURIComponent(text)}`;

async function sendTalk() {
  const text = document.getElementById("text").value.trim();
  if (!text) return toast("Speak or type first / 请先说话或打字");
  const from = lang !== "both" ? lang : /[\u4e00-\u9fff]/.test(text) ? "zh" : "en";
  const base = { q: "お客様から", src: text, srcLang: from, from: view.from };
  go("busy", { src: text, links: [["", gUrl(text, from, "ja")]] }); const mine = view;
  let res;
  try { res = { ...base, text: await translate(text, from, "ja") }; }
  catch { res = { ...base, text: "自動翻訳できませんでした", google: gUrl(text, from, "ja") }; }
  if (view === mine) go("result", res);
}
async function sendCrew() {
  const text = document.getElementById("text").value.trim();
  if (!text) return toast("話すか、文字を入力してください");
  const to = langs();
  go("busy", { src: text, links: to.map(l => [l === "en" ? "（英語）" : "（中国語）", gUrl(text, "ja", l)]) }); const mine = view;
  try {
    const out = await Promise.all(to.map(l => translate(text, "ja", l)));
    if (view === mine) go("custom", { q: { ja: text, ...Object.fromEntries(to.map((l, i) => [l, out[i]])) } });
  } catch {
    if (view !== mine) return;
    go("crewTalk", { text });
    document.getElementById("trnote").textContent = "自動翻訳できませんでした。下のボタンで翻訳を開いてください。";
    document.getElementById("glinks").innerHTML = to.map(l => `<a class="btn wide" target="_blank" rel="noopener noreferrer" href="${esc(gUrl(text, "ja", l))}">Google翻訳で開く（${l === "en" ? "英語" : "中国語"}）</a>`).join("");
  }
}

// ---------- バス会社の登録 ----------
function useCompany(id) {
  conf.company = id; conf.route = routes()[0].id; conf.pat = 0; conf.ic = company().ic;
  trip = newTrip(); saveConf();
}
function storeCompanies(list) {
  try { localStorage.setItem("bus-kaiwa-companies", JSON.stringify(list)); }
  catch { toast("端末の空き容量が足りず、登録できませんでした"); return false; }
  imported = list; return true;
}
async function readFile(file) {
  if (!file) return;
  const mine = view;
  let parsed;
  if (/\.zip$/i.test(file.name)) {
    try { parsed = { company: { ...await parseGtfs(await file.arrayBuffer(), { id: "zip:" + file.name, name: "" }) }, errors: [], warns: [] }; }
    catch (e) { parsed = { errors: [/[ぁ-ん]/.test(e.message) ? e.message : "ファイルを読み取れませんでした。"], warns: [] }; }
  } else parsed = await loadBook(file);
  if (view === mine) go("importer", { parsed });
}

// 公開データからの登録
let feeds = [];
const fmtDay = d => d ? new Date(d + "T00:00").toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric" }) : "不明";
function showFeeds() {
  const pref = +document.getElementById("feedpref").value, q = norm(document.getElementById("feedq").value);
  const hit = feeds.filter(f => (!pref || f.pref === pref) && (!q || norm(f.org + f.name).includes(q)));
  document.getElementById("feedstat").textContent = !pref && !q ? `${feeds.length}件あります。都道府県か名前でしぼってください。` : hit.length ? `${hit.length}件` : "見つかりません。公開データのない会社かもしれません。";
  document.getElementById("feedlist").innerHTML = (pref || q ? hit.slice(0, 60) : []).map(f => `<li><button class="btn wide feed" data-act="feed" data-v="${esc(f.key)}"><span>${esc(f.name)}<small>${esc(f.org)}${f.pref ? `・${PREFS[f.pref - 1] || ""}` : ""}</small></span></button></li>`).join("");
}
function openFeeds() {
  go("feeds"); const mine = view;
  loadFeeds().then(l => { feeds = l; if (view === mine) showFeeds(); }).catch(() => { if (view === mine) document.getElementById("feedstat").textContent = "一覧を受信できませんでした。電波のよいところで開き直してください。"; });
}
async function useFeed(key) {
  const mine = view;
  toast("路線データを受信しています");
  try {
    const f = (await loadFeeds()).find(x => x.key === key);
    if (!f) throw new Error("このデータは公開が終わっています。");
    const r = await fetch(f.url);
    if (!r.ok) throw new Error("feed");
    const c = await parseGtfs(await r.arrayBuffer(), { id: "gtfs:" + key, key, name: f.name.includes(f.org) || f.org === f.name ? f.name : `${f.org} ${f.name}`, org: f.org, feed: f.name, license: f.license, to: f.to, savedAt: savedAt() });
    if (view !== mine) return;
    const old = imported.find(x => x.id === c.id);
    c.ic = old ? (conf.company === c.id ? conf.ic : old.ic) : false;
    if (old?.fix) { c.fix = old.fix; c.table = c.table.map(([ja, en, zh]) => [ja, c.fix[ja] || en, zh]); }
    c.routes.push(...(old?.routes || []).filter(r => !r.pats)); // スクショで足した路線は残す
    if (!storeCompanies([...imported.filter(x => x.id !== c.id), c])) return;
    useCompany(c.id); conf.duty = ""; saveConf(); goHome(); toast(`${c.routes.length}路線を入れました。${old ? "" : "ICカードが使える会社は、「設定」で切り替えてください"}`);
  } catch (e) { toast(/[ぁ-ん]/.test(e.message) ? e.message : "受信できませんでした。電波のよいところで、もう一度お試しください"); }
}

// スクショからの登録
const OCR = { src: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", integrity: "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F" };
const loadOcr = () => self.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
  const t = Object.assign(document.createElement("script"), { ...OCR, crossOrigin: "anonymous", onload: ok, onerror: () => { t.remove(); no(new Error("load")); } });
  document.head.append(t);
});
// 小さい文字も読めるように拡大し、白黒にする
async function forOcr(file) {
  const img = await createImageBitmap(file), k = Math.min(3, Math.max(1, 2000 / img.width), 6000 / img.height);
  const c = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k }), g = c.getContext("2d");
  g.filter = "grayscale(1)"; g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
// 読み取った文字から、時刻・番号・記号を除いて停留所名らしい行だけ残す
const stopLines = text => text.split("\n").map(l => l.normalize("NFKC")
    .replace(/(?<=[^\x00-\x7f]) +(?=[^\x00-\x7f])/g, "").replace(/\d{1,2}[::]\d{2}/g, " ")
    .replace(/^(?:[^\p{L}\p{N}]+|\d+(?=[\s.):])|[A-Za-z](?=\s))+/u, "").replace(/^[\x21-\x7e]{1,3} +(?=[^\x00-\x7f])/, "").replace(/[^\p{L}\p{N})]+$/u, "").trim())
  .filter(l => /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]{2}|^[\p{sc=Han}]/u.test(l) && l.length <= 30);
// 乗換案内や時刻表の画面によくある、停留所名ではない言葉
const NOT_STOP = /時刻|検索|乗換|乗り換え|運賃|料金|所要|\d+円|\d+分|約\d|ルート|地図|閉じる|戻る|設定|共有|広告|お気に入り|現在|遅れ|定刻|到着|出発|予定|平日|土曜|日曜|祝日|休日|始発|終電|終バス|のりば|番線|詳細|表示|ログイン|メニュー|アプリ|ホーム$|お知らせ|停留所|バス停|行き$|方面|発$|着$|徒歩|経由|保存|登録|更新|線$/;
function addLine(text, off) {
  const d = document.createElement("div");
  d.className = "line" + (off ? " off" : "");
  d.innerHTML = `<input aria-label="停留所名" maxlength="80" value="${esc(text)}"><button type="button" class="btn small" data-act="lineOff">${off ? "戻す" : "消す"}</button>`;
  document.getElementById("lines").append(d);
  return d.querySelector("input");
}
async function readShots(files) {
  if (!files.length) return;
  const mine = view;
  let got = 0;
  const status = t => { mine.status = t; if (view === mine) document.getElementById("ocr").textContent = t; };
  document.getElementById("shots").replaceChildren(...[...files].map(f => Object.assign(new Image(), { src: URL.createObjectURL(f), alt: "選んだスクショ", className: "shot" })));
  let worker;
  try {
    status("読み取りの準備をしています");
    await loadOcr();
    worker = await Tesseract.createWorker("jpn");
    let n = 0;
    for (const f of files) {
      status(`読み取っています（${++n}/${files.length}枚）`);
      const { data } = await worker.recognize(await forOcr(f));
      if (view !== mine) return;
      for (const l of stopLines(data.text)) { addLine(l, NOT_STOP.test(l)); got++; }
    }
    status(got ? "読み取りました。下の一覧で、停留所でないものを消し、間違いを直してください。" : "停留所名を読み取れませんでした。下の欄に入力してください。");
  } catch { status("読み取れませんでした。電波のよいところでもう一度選ぶか、下の欄に入力してください。"); }
  finally { worker?.terminate(); }
}
function saveShot(f) {
  const name = f.name.trim(), ja = f.ja.trim();
  const list = [...document.querySelectorAll("#lines .line:not(.off) input")].map(i => i.value.split(/[/／]/).map(x => x.trim())).filter(a => a[0]).map(([j, en, zh]) => ({ ja: j, en: en || j, zh: zh || j }));
  if (!name || !ja) return toast("会社名と路線名を入れてください");
  if (list.length < 2) return toast("停留所を2つ以上入れてください");
  const old = imported.find(c => c.name === name), cid = old?.id || name, id = `${cid}/${ja}`;
  if (old?.routes.some(r => r.id === id) && view.again !== id) { view.again = id; return toast(`「${ja}」は登録済みです。置き換えるときは、もう一度押してください`); }
  const c = { ...(old || { id: name, name, ic: false }), savedAt: savedAt() };
  c.routes = [...(old?.routes || []).filter(r => r.id !== id), { id, ja, en: ja, zh: ja, no: f.no.trim(), stops: list }];
  if (!storeCompanies([...imported.filter(x => x !== old), c])) return;
  delete conf.no[id];
  if (conf.company !== cid) useCompany(cid);
  conf.duty = ""; trip = newTrip(); saveConf(); openNames(id, true); toast(`「${ja}」を登録しました。英語名を確かめてください`);
}
const savedAt = () => new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric" });

// ---------- 英語名 ----------
const noEn = o => !o.en || (o.en === o.ja && JA.test(o.ja));
function openNames(rid, first) {
  go("names", { rid, first });
  const mine = view, r = routes().find(x => x.id === rid);
  if (![r, ...stopList(r)].some(noEn)) return;
  const status = t => { if (view === mine) document.getElementById("namestat").textContent = t; };
  status("英語名を作っています。");
  onDict = n => status(`読みの辞書を受信しています（${n}%）。初回だけ約18MBを受信するので、Wi-Fiをおすすめします。`);
  loadTokenizer().then(tk => {
    if (view !== mine) return;
    let left = 0;
    for (const i of document.querySelectorAll("[data-name]")) {
      if (!i.value) i.value = englishName(i.dataset.name === "@route" ? r.ja : i.dataset.name, tk, i.dataset.name === "@route");
      if (!i.value) left++;
    }
    status(left ? `${left}件は読み方がわかりませんでした。空欄に入れてください。` : "英語名を作りました。確かめてください。");
  }).catch(() => status("英語名を自動で作れませんでした。電波のよいところで開き直すか、下の欄に入れてください。"));
}
const crewOf = id => routes().find(r => r.id === id);
function saveNames(form) {
  const v = Object.fromEntries([...form.querySelectorAll("[data-name]")].map(i => [i.dataset.name, fixKana(i.value.trim())]));
  const c = { ...company() };
  c.routes = c.routes.map(r => r.id !== view.rid ? r : { ...r, en: v["@route"] || r.ja, ...(r.stops && { stops: r.stops.map(s => ({ ...s, en: v[s.ja] || s.ja })) }) });
  if (crewOf(view.rid)?.pats) {
    // 直したものは控えておき、データを新しくしたときにも引き継ぐ
    c.fix = { ...c.fix };
    c.table = c.table.map(([ja, en, zh]) => { if (v[ja] && v[ja] !== en) c.fix[ja] = en = v[ja]; return [ja, en, zh]; });
  }
  if (!storeCompanies(imported.map(x => x.id === c.id ? c : x))) return;
  goHome(); toast("英語名を保存しました");
}
// Excelで入れた路線の空欄をまとめて埋める
async function fillNames(id) {
  if (!imported.find(c => c.id === id)?.routes.some(r => r.stops && [r, ...r.stops].some(noEn))) return;
  toast("読み込みました。空欄の英語名を作っています。初回は約18MBを受信します");
  try {
    const tk = await loadTokenizer(), memo = {};
    let n = 0;
    const en = (o, isRoute) => { if (!noEn(o)) return o; const e = memo[(isRoute ? "@" : "") + o.ja] ??= englishName(o.ja, tk, isRoute); if (e) n++; return { ...o, en: e || o.ja }; };
    const list = imported.map(c => c.id !== id ? c : { ...c, routes: c.routes.map(r => !r.stops ? r : ({ ...en(r, true), stops: r.stops.map(s => en(s)) })) });
    if (storeCompanies(list)) toast(`英語名を${n}件作りました。「設定」の「停留所の英語名を確認・直す」で確かめてください`);
  } catch { toast("英語名を自動で作れませんでした。「設定」の「停留所の英語名を確認・直す」から、もう一度作れます"); }
}

// ---------- 操作 ----------
const ACT = {
  home: goHome,
  setup: () => go("setup"),
  favEdit: () => go("favEdit"),
  fav: v => {
    conf.fav = conf.fav.includes(v) ? conf.fav.filter(x => x !== v) : [...conf.fav, v];
    saveConf(); render(true); $app.querySelector(`.fav[data-v="${v}"]`).focus({ preventScroll: true });
  },
  importer: () => go("importer"),
  duty: () => go("duty"),
  start: (v, b) => {
    conf.route = v; conf.pat = +b.dataset.pat; conf.duty = today();
    conf.recent = [v, ...conf.recent.filter(x => x !== v)].slice(0, 3);
    trip = newTrip(); lang = "both"; saveConf(); goHome();
  },
  endDuty: () => { conf.duty = ""; trip = newTrip(); lang = "both"; saveConf(); goHome(); },
  saveCompany: () => {
    const c = { ...view.parsed.company, savedAt: savedAt() };
    if (!storeCompanies([...imported.filter(x => x.id !== c.id), c])) return;
    for (const r of c.routes) if (r.no) delete conf.no[r.id]; // 前に手で入れた番号より新しい表を優先
    useCompany(c.id); conf.duty = ""; saveConf();
    goHome(); toast("読み込みました。乗務する路線を選んでください"); fillNames(c.id);
  },
  delCompany: () => {
    if (!view.del) { view.del = true; return render(true); }
    const c = company();
    if (!storeCompanies(imported.filter(x => x !== c))) return;
    useCompany(SAMPLE.id); conf.duty = ""; saveConf(); view.del = null; render(true); toast(`${c.name}を削除しました`);
  },
  show: v => go("show", { id: v }),
  crewTalk: () => go("crewTalk"),
  talk: () => go("talk", { from: view.id }),
  mic, sendTalk, sendCrew,
  lang: v => {
    // 片方の言語だけで訳した自由文は、訳のある言語にしか切り替えない
    if (view.name === "custom" && v !== "both" && !view.q[v]) return toast("この文はもう一方の言語に訳していません");
    stopMic();
    const t = document.getElementById("text"); if (t) view.text = t.value;
    lang = v; render(true);
  },
  reset: () => { trip = newTrip(); lang = "both"; view.name === root() ? render() : goHome(); },
  pad: () => go("pad", { expr: "", edit: false }),
  padBack: () => go("pad", { expr: view.expr }),
  fare: () => go("fare", { expr: view.expr }),
  key: v => {
    const e = view.expr, op = v === "×" || v === "＋";
    if (v === "全部消す") view.expr = "";
    else if (v === "消す") view.expr = e.slice(0, -1);
    else if (op) view.expr = e && e.replace(/[×＋]$/, "") + v;
    else {
      // 人数を掛けた直後に数字を押したら、次の運賃とみなして＋を補う
      const next = (view.closed ? e + "＋" : e) + v;
      const last = next.split(/[×＋]/).at(-1);
      if (/^0/.test(last) || last.length > 5) return;
      view.expr = next;
    }
    view.closed = false; render(true);
    $app.querySelector(`[data-act="key"][data-v="${v}"]`).focus({ preventScroll: true });
  },
  times: v => { view.expr += "×" + v; view.closed = true; render(true); },
  memoEdit: () => { trip.adult ??= 1; view.edit = !view.edit; render(true); },
  memo: (v, b) => { const k = b.dataset.k; trip[k] = Math.min(99, Math.max(0, trip[k] + +v)); render(true); },
  shot: () => go("shot"),
  names: () => openNames(conf.route === "free" ? routes()[0].id : conf.route),
  feeds: openFeeds,
  feed: v => { conf.pref = document.getElementById("feedpref").value; saveConf(); useFeed(v); },
  feedUpdate: () => useFeed(company().key),
  free: () => { conf.route = "free"; conf.duty = today(); trip = newTrip(); lang = "both"; saveConf(); goHome(); },
  lineAdd: () => addLine("").focus(),
  lineOff: (_, b) => { b.textContent = b.parentNode.classList.toggle("off") ? "戻す" : "消す"; },
  num: v => { const n = view.num || ""; view.num = v === "⌫" ? n.slice(0, -1) : (n + v).replace(/^0+/, "").slice(0, 3); render(true); $app.querySelector(`[data-act="num"][data-v="${v}"]`).focus({ preventScroll: true }); },
  ticket: () => { trip.ticket = +view.num; const p = phrase("ticket"); go("result", { q: p.ja, text: `${trip.ticket}番`, from: p.id, next: trip.adult === null ? ["people"] : [] }); },
  noTicket: () => { trip.ticket = 0; const p = phrase("ticket"); go("result", { q: p.ja, text: "整理券を持っていません", from: p.id, next: conf.route === "free" ? [] : ["board"] }); },
  noEdit: v => { view.noEdit = v; render(true); $app.querySelector(".noform input").focus(); },
  count: (v, b) => { const k = b.dataset.k; view.n[k] = Math.min(99, Math.max(0, view.n[k] + +v)); render(true); $app.querySelector(`[data-k="${k}"][data-v="${v}"]:not(:disabled)`)?.focus(); },
  people: () => {
    trip.adult = view.n.adult; trip.child = view.n.child;
    const p = phrase("people");
    go("result", { q: p.ja, text: `大人${trip.adult}人・子ども${trip.child}人`, from: p.id, next: trip.board === null && trip.ticket === null ? [conf.route === "free" ? "ticket" : "board"] : p.next });
  },
  stop: v => {
    const p = phrase(view.id), i = +v;
    trip[p.type] = i;
    if (p.type === "board" && trip.alight !== null && trip.alight <= i) trip.alight = null;
    go("result", { q: p.ja, text: stops()[i].ja + (p.type === "board" ? " から" : " まで"), from: p.id, next: trip.adult === null ? p.next : trip.board === null ? ["board"] : [] });
  },
  choose: v => { const p = phrase(view.id), o = p.options[v]; go("result", { q: p.ja, text: o.ja, urgent: o.urgent, from: p.id, next: o.next || p.next }); },
  ack: v => {
    const id = view.id, q = view.shown.ja;
    go("result", { q, text: UI[v].ja, from: id, next: v === "ok" && id ? phrase(id).next : [] });
  },
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (b && !b.disabled) ACT[b.dataset.act](b.dataset.v, b);
});
document.addEventListener("toggle", e => { if (e.target.matches("details")) moreOpen = e.target.open; }, true);
document.addEventListener("change", e => {
  const k = e.target.dataset.ch, v = e.target.value;
  if (e.target.id === "feedpref") return feeds.length && showFeeds();
  if (e.target.dataset.name) e.target.value = fixKana(e.target.value);
  if (!k) return;
  if (k === "file") return readFile(e.target.files[0]);
  if (k === "company") { useCompany(v); conf.duty = ""; view.del = null; saveConf(); return render(true); }
  if (k === "nameRoute") return openNames(v);
  if (k === "shots") return readShots(e.target.files);
  conf[k] = !!v; saveConf();
  render(true);
});
document.addEventListener("submit", e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === "nameform") return saveNames(e.target);
  if (e.target.id === "shotform") return saveShot(f);
  if (e.target.matches(".noform")) { conf.no[e.target.dataset.id] = f.no.normalize("NFKC").trim(); view.noEdit = null; saveConf(); render(true); }
});
document.addEventListener("input", e => {
  if (e.target.id === "feedq") return feeds.length && showFeeds();
  if (e.target.id !== "find") return;
  const q = norm(e.target.value);
  let n = 0;
  for (const li of document.querySelectorAll("#routes > li")) { li.hidden = !li.dataset.find.includes(q); n += !li.hidden; }
  document.getElementById("none").hidden = n > 0;
  document.getElementById("recent")?.toggleAttribute("hidden", !!q);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (view.name === "home" && !onDuty() && tripEmpty()) go("duty"); // 日が変わったら路線を選び直す
});
if (history.state?.sub) history.replaceState(null, ""); // 再読み込みのあとは一覧から始める
render();
