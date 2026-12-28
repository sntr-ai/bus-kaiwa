"use strict";
const $app = document.getElementById("app");
const LANGS = { en: { tag: "en", voice: "en-US", tr: "en", g: "en", name: "English" },
                zh: { tag: "zh-Hans", voice: "zh-CN", tr: "zh", g: "zh-CN", name: "中文" } };

// ---------- 状態 ----------
let conf = { route: "free", pat: 0, ic: false, card: false, qr: false, fav: [], duty: "", recent: [] };
try { conf = { ...conf, ...JSON.parse(localStorage.getItem("bus-kaiwa") || "{}") }; } catch {}
// 登録した路線。{ routes, savedAt }
let data = { routes: [], savedAt: "" };
try { data = JSON.parse(localStorage.getItem("bus-kaiwa-routes")) || moveOld(); } catch {}
// 会社を選べた頃の保存データからは、Excelやスクショで入れた路線だけを引き継ぐ
function moveOld() {
  const old = JSON.parse(localStorage.getItem("bus-kaiwa-companies") || "[]").filter(c => !c.name.includes("記入例"));
  const d = { routes: old.flatMap(c => c.routes.filter(r => r.stops)), savedAt: old.find(c => c.id === conf.company)?.savedAt || "" };
  localStorage.setItem("bus-kaiwa-routes", JSON.stringify(d));
  localStorage.removeItem("bus-kaiwa-companies");
  return d;
}
// 路線番号の小さい順。「副21」は中の数字で比べて「21」の次に置き、数字のない番号は最後にする
const byNo = (a, b) => {
  const [x, y] = [a, b].map(r => { const no = (r.no || "").normalize("NFKC"), m = /\d+/.exec(no); return { no, n: m ? +m[0] : Infinity, head: m ? m.index : 0 }; });
  return (x.n === y.n ? 0 : x.n - y.n) || x.head - y.head || x.no.localeCompare(y.no, "ja", { numeric: true }) || (a.ja || "").localeCompare(b.ja || "", "ja");
};
const routes = () => [...data.routes].sort(byNo);
// 路線番号を別に持っていた頃の保存形式
if (conf.no) { for (const r of data.routes) r.no = conf.no[r.id] ?? r.no; delete conf.no; try { localStorage.setItem("bus-kaiwa-routes", JSON.stringify(data)); } catch {} }
if (conf.reverse) conf.pat = 1; // 以前の保存形式
for (const k of ["reverse", "company", "pref"]) delete conf[k];
if (conf.route !== "free" && !routes().some(r => r.id === conf.route)) { conf.route = "free"; conf.duty = ""; }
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
// 停留所は片道の一覧で持ち、折り返しは逆順にする
const dirStops = (r, d) => d ? [...r.stops].reverse() : r.stops;
const stops = () => dirStops(crewRoute(), conf.pat);
// 路線にあるすべての停留所（同じ名前は1つ）
const stopList = r => [...new Map(r.stops.map(x => [x.ja, x])).values()];
const usable = p => conf.route !== "free" || !["board", "alight"].includes(p.type);
const routeName = r => [r.no, r.ja].filter(Boolean).join("　");
const routeHead = r => `${r.no ? `<b class="no">${esc(r.no)}</b>` : ""}${esc(r.ja || "")}`;
const sameRoute = (a, b) => (a.no || "") === (b.no || "") && (a.ja || "") === (b.ja || ""); // 番号と路線名が同じなら同じ路線
const routeKey = r => JSON.stringify([r.no || "", r.ja || ""]);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const unsure = r => stopList(r).filter(s => !s.ok).length; // 英語表記をまだ確かめていない停留所の数
// いま使える支払い方法を並べた言葉。「現金かクレジットカード」など
const payWays = () => {
  const on = Object.keys(PAYS).filter(k => conf[k]).map(k => PAYS[k]);
  const join = (l, cash, sep, or) => { const a = [cash, ...on.map(x => x[l])], z = a.pop(); return a.length ? a.join(sep) + or + z : z; };
  return { ja: join("ja", "現金", "、", "か"), en: join("en", "cash", ", ", " or "), zh: join("zh", "现金", "、", "或") };
};
const payLine = () => { const w = payWays(); return ["ic", "card", "qr"].some(k => conf[k]) ? { en: w.en.replace("cash", "Cash"), zh: w.zh } : { en: "Cash only", zh: "仅限现金" }; };
const phrase = id => {
  const p = PHRASES.find(x => x.id === id);
  if (p.accepted && conf[p.setting]) return { ...p, ...p.accepted, next: [] };
  const w = payWays();
  return { ...p, ...Object.fromEntries(["ja", "en", "zh"].map(l => [l, p[l].replace("{pay}", w[l])])) };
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

const WAYS = `<button class="btn wide" data-act="add" data-v="paste">コピペで入れる</button><button class="btn wide" data-act="add" data-v="shot">スクショで入れる</button><button class="btn wide" data-act="importer">エクセルで入れる</button>`;

// ---------- 画面 ----------
const VIEWS = {
  home: () => `<div class="crew"><header class="bar"><h1 tabindex="-1"><small>${esc(routeName(crewRoute()))}</small>${conf.route === "free" ? "乗務中" : `${esc(stops().at(-1).ja)} 行き`}</h1>
      <div class="acts"><button class="btn small" data-act="duty">路線を変える</button><button class="btn small" data-act="setup">設定</button></div></header>
    <section><h2>お客様の言語</h2>${seg({ both: "両方", en: "英語", zh: "中国語" })}</section>
    ${tripCard()}
    <section><div class="row"><h2>よく使う</h2>${favs().length ? `<button class="btn small" data-act="favEdit">選び直す</button>` : ""}</div>
      ${favs().length ? `<div class="tiles">${favs().map(tile).join("")}</div>` : `<button class="btn wide" data-act="favEdit">よく使う質問を登録する</button>`}</section>
    <section><h2>聞く</h2><div class="tiles">${PHRASES.filter(p => p.group === "ask" && usable(p)).map(p => tile(p.id)).join("")}</div></section>
    <section><h2>伝える</h2><div class="tiles">${tile("pad")}${tells(false)}</div>
      <details ${moreOpen ? "open" : ""}><summary>ほかの案内</summary><div class="tiles">${tells(true)}</div></details></section>
    <button class="btn wide" data-act="crewTalk">${ICON.mic}自由に話す・入力する</button>
    <p class="note">必ず停車中に操作してください。</p></div>`,

  duty: () => {
    const rs = routes();
    const card = r => {
      const btns = [0, 1].map(d => {
        const s = dirStops(r, d), loop = s[0].ja === s.at(-1).ja && s.length > 2;
        return `<button class="btn" data-act="start" data-v="${esc(r.id)}" data-pat="${d}">${esc(loop ? `${s[1].ja} 方面` : `${s.at(-1).ja} 行き`)}</button>`;
      });
      return `<li class="trip" data-find="${esc(norm([r.no || "", r.ja, ...stopList(r).map(x => x.ja)].join(" ")))}"><div class="row"><h2>${routeHead(r)}</h2></div>
        ${unsure(r) ? `<button class="btn wide check" data-act="names" data-v="${esc(r.id)}">英語表記を確かめる（残り${unsure(r)}）</button>` : ""}
        <div class="dirs">${btns.join("")}</div></li>`;
    };
    const recent = rs.length > 5 ? conf.recent.map(id => rs.find(r => r.id === id)).filter(Boolean) : [];
    return `<div class="crew"><header class="bar"><h1 tabindex="-1">${rs.length ? "乗務する路線を選ぶ" : "乗務をはじめる"}</h1>${onDuty() ? back : ""}</header>
    ${rs.length ? "" : `<section class="trip">
      <button class="btn main wide" data-act="free">路線を登録せずに始める</button><p class="note">整理券の番号を聞き、運賃表示を見て計算します。停留所の一覧は出ません。</p></section>
      <section class="trip"><h2>停留所の一覧も使いたいとき</h2>
      ${WAYS}</section>`}
    ${rs.length > 5 ? `<label>路線番号・路線名・停留所名でさがす<input type="search" id="find" autocomplete="off"></label>` : ""}
    ${recent.length ? `<section id="recent"><h2>最近乗務した路線</h2><ul class="routes">${recent.map(card).join("")}</ul></section>` : ""}
    ${rs.length ? `<section>${recent.length ? "<h2>すべての路線</h2>" : ""}<ul class="routes" id="routes">${rs.map(card).join("")}</ul><p id="none" hidden>見つかりません。別の言葉でさがしてください。</p></section>` : ""}
    ${onDuty() ? `<button class="btn wide" data-act="endDuty">今日の乗務を終える</button>` : ""}
    ${rs.length ? `<button class="btn wide" data-act="routes">登録した路線の一覧・追加</button><button class="btn wide" data-act="free">路線を選ばずに始める</button>` : `<button class="btn wide" data-act="routes">保存用URLから路線を戻す</button>`}
    <button class="btn wide" data-act="setup">設定</button>
    <p class="note">${data.savedAt ? `路線データ：${esc(data.savedAt)}に登録（自動で保存しています）<br>` : ""}個人が作った試作版です。バス会社の公式アプリではありません。</p></div>`;
  },

  setup: () => `<div class="crew">${crewBar("設定")}
    <button class="btn wide" data-act="routes">登録した路線の一覧</button>
    ${Object.entries(PAYS).map(([k, p]) => `<label>${p.label}<select data-ch="${k}"><option value="">使えない</option><option value="1" ${conf[k] ? "selected" : ""}>使える</option></select></label>`).join("")}
    <button class="btn main wide" data-act="home">これで決定</button></div>`,

  // 登録した路線の一覧。1路線ずつ編集・削除できる
  routes: () => {
    const rs = routes();
    return `<div class="crew">${crewBar(rs.length ? `登録した路線（${rs.length}）` : "登録した路線")}
    <section class="trip"><h2>路線を足す</h2>${WAYS}</section>
    ${rs.length ? `<p><strong>自動で保存しています。</strong>次に開いたときも、そのまま使えます。</p><ul class="routes">${rs.map(r => `<li class="trip"><h2>${routeHead(r) || "（番号なし）"}</h2>
      <p>${esc(r.stops[0].ja)} から ${esc(r.stops.at(-1).ja)}（${r.stops.length}停留所）</p>
      ${unsure(r) ? `<button class="btn wide check" data-act="names" data-v="${esc(r.id)}">英語表記を確かめる（残り${unsure(r)}）</button>` : `<button class="btn wide" data-act="names" data-v="${esc(r.id)}">英語表記を直す</button>`}
      <div class="dirs"><button class="btn" data-act="edit" data-v="${esc(r.id)}">編集</button><button class="btn ${view.del === r.id ? "danger" : ""}" data-act="delRoute" data-v="${esc(r.id)}">${view.del === r.id ? "本当に削除" : "削除"}</button></div></li>`).join("")}</ul>` : "<p>まだ登録していません。</p>"}
    ${rs.length ? `<section class="trip"><h2>機種を変えるとき</h2><p>保存用URLを作り、新しいスマホで開くと、同じ路線を使えます。控えとしてメモに残しておくこともできます。</p>
      <button class="btn wide" data-act="makeLink">保存用URLを作ってコピー</button>
      <div id="link" class="stack" hidden><label>保存用URL<textarea id="linkurl" rows="3" readonly></textarea></label><p class="note" id="linknote"></p></div></section>` : ""}
    <section class="trip"><h2>保存用URLから戻す</h2><label>保存用URL<textarea id="linkin" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>
      <button class="btn wide" data-act="readLink">読み込む</button></section></div>`;
  },
  // 保存用URLの中身を見せてから登録する
  restore: () => `<div class="crew">${crewBar(view.auto ? "前に登録した路線" : "保存用URLの路線")}
    ${view.auto ? "<p><strong>この端末には、登録した路線が残っていません。</strong>開いたアドレスに入っている路線を、登録し直せます。</p>" : ""}
    <div class="caution"><strong>自分で作ったURLか、信頼できる人のURLのときだけ登録してください。</strong>停留所名と英語表記は、そのままお客様に見せます。</div>
    <section class="trip"><h2>この${view.list.length}路線を登録しますか</h2>${view.list.map(r => `<details><summary>${esc(routeName(r) || "（番号なし）")}：${r.stops.length}停留所</summary><ol>${r.stops.map(s => `<li>${esc(s.ja)}<br><small lang="en">${esc(s.en)}</small></li>`).join("")}</ol></details>`).join("")}
    ${view.list.some(r => data.routes.some(x => sameRoute(x, r))) ? `<p><strong>同じ番号・路線名の登録済みの路線は、この内容に置き換えます。</strong></p>` : ""}
    <button class="btn main wide" data-act="saveLink">この内容で登録する</button></section></div>`,

  favEdit: () => `<div class="crew">${crewBar("よく使う質問を選ぶ")}<p>押すと登録、もう一度押すと外れます。登録した順に一覧の上に並びます。</p>
    <div class="stack">${["pad", ...PHRASES.map(p => p.id)].sort((a, b) => (item(a).group === "tell") - (item(b).group === "tell")).map(id => { const n = conf.fav.indexOf(id) + 1;
      return `<button class="fav" data-act="fav" data-v="${id}" aria-pressed="${!!n}"><b>${n || ""}</b><span>${label(id)}</span><small>${n ? "登録中" : "登録する"}</small></button>`; }).join("")}</div>
    <button class="btn main wide" data-act="home">これで決定</button></div>`,

  importer: () => {
    const p = view.parsed, bad = p?.errors.length;
    const list = a => `<ul>${a.slice(0, 20).map(x => `<li>${esc(x)}</li>`).join("")}${a.length > 20 ? `<li>ほか${a.length - 20}件</li>` : ""}</ul>`;
    return `<div class="crew">${crewBar("エクセルで入れる")}
    ${p && !bad ? `<form id="bookform" class="stack"><p><strong>${p.routes.length}路線を見つけました。</strong>番号・路線名・停留所が正しいか確かめてください。</p>
      ${p.routes.length > 3 ? `<div class="dirs"><button type="button" class="btn" data-act="pickAll" data-v="1">すべて選ぶ</button><button type="button" class="btn" data-act="pickAll">すべて外す</button></div>` : ""}
      ${p.routes.map((r, i) => `<section class="trip book" data-i="${i}"><label class="pick"><input type="checkbox" name="on" checked><span>登録する</span></label>
        <label>路線番号（必須）<input name="no" maxlength="8" autocomplete="off" value="${esc(r.no)}"></label>
        <label>路線名（なくてもよい）<input name="ja" maxlength="40" autocomplete="off" value="${esc(r.ja)}"></label>
        <p>${esc(r.stops[0].ja)} から ${esc(r.stops.at(-1).ja)}</p>
        <details><summary>${r.stops.length}停留所</summary><ol>${r.stops.map(x => `<li>${esc(x.ja)}</li>`).join("")}</ol></details></section>`).join("")}
      ${p.warns.length ? `<section class="trip"><h2>停留所ではないとみなした文字</h2>${list(p.warns)}</section>` : ""}
      <button class="btn main wide">選んだ路線を登録する</button></form>` : ""}
    ${bad ? `<section class="trip error"><h2>登録できませんでした</h2>${list(p.errors)}<p>表に、路線番号（または路線名）と停留所名があるか確かめてください。停留所の列をコピーして「コピペで入れる」に貼り付ける方法もあります。</p></section>` : ""}
    ${!p ? `<section class="trip"><h2>会社の表をそのまま選べます</h2><p>路線番号・路線名・停留所の場所を自動で見分けます。停留所が縦に並ぶ表でも、横に並ぶ表でも、路線ごとにシートが分かれていても構いません。</p>
      <p class="note">表がないときは、ひな形に書いて使えます。</p><a class="btn wide" href="template.xlsx" download="路線登録ひな形.xlsx">ひな形を受け取る</a></section>` : ""}
    <section class="trip"><h2>${p ? "別のファイルを選ぶ" : "ファイルを選ぶ"}</h2>
      <label>Excelファイル（.xlsx）<input type="file" data-ch="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <p class="note">ファイルはこの端末の中だけで読み取り、外部には送信しません。</p></section>
    </div>`;
  },

  // 英語表記の確認。よみが正しければ英語表記も決まるので、よみを確かめてもらう
  names: () => {
    const r = routes().find(x => x.id === view.rid), left = stopList(r).filter(s => !s.ok), list = left.length ? left : stopList(r); // 確かめ終えた路線なら、直せるように全部出す
    const row = s => `<div class="stop" data-stop="${esc(s.ja)}"><strong>${esc(s.ja)}</strong>
      <label>よみ<input name="yomi" value="${esc(s.yomi || "")}" maxlength="80" autocomplete="off"></label>
      <label>英語表記<input name="en" value="${esc(noEn(s) ? "" : s.en)}" lang="en" maxlength="80" autocomplete="off" autocapitalize="words"></label></div>`;
    return `<div class="crew">${crewBar(`<small>${esc(routeName(r))}</small>${left.length ? "英語表記を確かめる" : "英語表記を直す"}`)}
    <p>${left.length ? "<strong>よみが正しいか確かめてください。</strong>" : ""}よみを直すと、英語表記も変わります。よみに空白を入れると、英語表記もそこで区切れます。</p>
    <p id="namestat" role="status"></p>
    <form id="nameform"><section class="trip"><h2>停留所（${list.length}）</h2>${list.map(row).join("")}</section>
      <button class="btn main wide">${left.length ? "よみは正しい・決定" : "決定"}</button></form></div>`;
  },

  // コピペ・スクショでの登録と、登録した路線の修正
  add: () => {
    const r = view.edit && routes().find(x => x.id === view.edit), m = view.mode;
    return `<div class="crew">${crewBar(r ? "路線を編集" : m === "paste" ? "コピペで入れる" : "スクショで入れる")}
    ${r ? "" : m === "paste" ? `<section class="trip"><h2>1. 停留所の一覧を貼り付ける</h2>
      <p><strong>改行するごとに、次の停留所になります。</strong>始発から順に並べてください。AIが出した一覧も、そのまま貼り付けられます。</p>
      <label>停留所の一覧<textarea id="paste" rows="8" placeholder="中央駅&#10;市役所前&#10;桜町一丁目"></textarea></label>
      <button class="btn main wide" data-act="paste">下の一覧に入れる</button>
      <details><summary>AIに一覧を作ってもらう</summary><div class="stack"><p>下のボタンで頼み方の文を写し、AIに貼り付けて、会社名と路線を書き足してください。公式サイトの時刻表や路線図も一緒に渡すと、間違いが減ります。</p>
      <button class="btn wide" data-act="copyAsk">AIへの頼み方を写す</button></div></details></section>`
    : `<section class="trip"><h2>1. スクショを選ぶ</h2><div class="caution"><strong>停留所名の部分だけに切り取って</strong>から選んでください。時計・ボタン・広告なども文字として取り込まれます。</div>
      <label>スクショ・写真<input type="file" data-ch="shots" accept="image/*" multiple></label>
      <p id="ocr" role="status">${esc(view.status || "")}</p><div class="stack" id="shots"></div>
      <p class="note">画像はこの端末の中だけで読み取り、外部には送信しません。初回は読み取り用の部品を受信するため、時間がかかります。</p></section>`}
    <form class="trip" id="addform"><h2>${r ? "" : "2. "}停留所を確かめる</h2>
      <div class="caution"><strong>実際の停留所と見比べてください。</strong>AIの一覧やスクショの読み取りには、抜け・余分・字の間違いがあります。略称は正式な名前に直してください。</div>
      <div id="lines" class="stack"></div><button type="button" class="btn wide" data-act="lineAdd">停留所を1つ足す</button>
      <label>路線番号（必須）<input name="no" required maxlength="8" autocomplete="off" value="${esc(r?.no || "")}"></label>
      <label>路線名（なくてもよい）<input name="ja" maxlength="40" autocomplete="off" value="${esc(r?.ja || "")}"></label>
      <button class="btn main wide">決定して英語表記へ</button></form>
    </div>`;
  },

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
        `<span lang="${LANGS[l].tag}">${esc(s[l])}</span>`).join("")}</span>${s.zh === s.ja && lang !== "en" ? "" : `<small lang="ja">${esc(s.ja)}</small>`}</button></li>`).join("")}</ul>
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
      <div class="break"><strong>${tr(payLine())}</strong></div>
      <button class="btn wide" data-act="padBack" lang="ja">金額を直す</button>${ackBtns()}`);
  },

  talk: () => pax(UI.talkQ, `${langs().map(l => `<button class="btn mic wide" data-act="mic" data-v="${l}" lang="${LANGS[l].tag}">${ICON.mic}<span>${LANGS[l].name}</span></button>`).join("")}
    <div class="note">${tr(UI.micNote)}</div>
    <label><span>${inline(UI.typeHere)}</span><textarea id="text" maxlength="500">${esc(view.text || "")}</textarea></label>
    <button class="opt go" data-act="sendTalk">${tr(UI.send)}</button>`),

  crewTalk: () => `<div class="crew">${crewBar("自由に話す・入力する")}
    <button class="btn mic wide" data-act="mic" data-v="ja">${ICON.mic}<span>日本語で話す</span></button>
    <p class="note">音声は、文字にするためにブラウザの提供元（GoogleやAppleなど）へ送られることがあります。送りたくない内容は、下の欄に入力してください。</p>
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
addEventListener("popstate", () => { go(root()); setAddr(); });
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

// ---------- 路線の登録 ----------
function storeData(d) {
  try { localStorage.setItem("bus-kaiwa-routes", JSON.stringify(d)); }
  catch { toast("端末の空き容量が足りず、登録できませんでした"); return false; }
  data = d;
  navigator.storage?.persist?.().catch(() => {}); // 空き容量が減っても消されにくくする
  keepAddr();
  return true;
}
// 路線が変わったら、乗務する路線を選び直す
function resetDuty() { conf.route = "free"; conf.pat = 0; conf.duty = ""; trip = newTrip(); saveConf(); }
async function readFile(file) {
  if (!file) return;
  const mine = view, parsed = await loadBook(file);
  if (view === mine) go("importer", { parsed });
}

// スクショからの登録
const OCR = { src: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", integrity: "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F" };
const loadOcr = () => self.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
  const t = Object.assign(document.createElement("script"), { ...OCR, crossOrigin: "anonymous", onload: ok, onerror: () => { t.remove(); no(new Error("load")); } });
  document.head.append(t);
});
// 読み取りの本体。計算部分を先につなぎ、言語データの受信先も検査済みのものに差し替えて、本体が検査なしで受信しに行かないようにする
const SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11];
let ocrParts = null;
const ocrWorker = async () => {
  await loadOcr();
  const [core, main, jpn] = await (ocrParts ??= Promise.all([
    `tesseract.js-core@5.1.1/tesseract-core-${WebAssembly.validate(new Uint8Array(SIMD)) ? "simd-" : ""}lstm.wasm.js`, "tesseract.js@5.1.1/dist/worker.min.js", "@tesseract.js-data/jpn@1.0.0/4.0.0_best_int/jpn.traineddata.gz",
  ].map(n => getPart(n))).catch(e => { ocrParts = null; throw e; }));
  const data = JSON.stringify(URL.createObjectURL(new Blob([jpn])));
  const url = scriptUrl(`{ const get = self.fetch; self.fetch = (u, o) => String(u).includes(".traineddata") ? get(${data}) : get(u, o); }\n`, core, "\n;", main);
  return Tesseract.createWorker("jpn", 1, { workerPath: url, workerBlobURL: false, cacheMethod: "none" });
};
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
const NOT_STOP = /時刻|検索|乗換|乗り換え|運賃|料金|所要|\d+円|\d+分|約\d|ルート|地図|閉じる|戻る|設定|共有|広告|お気に入り|現在|遅れ|定刻|到着|出発|予定|平日|土曜|日曜|祝日|休日|始発|終電|終バス|終点|備考|のりば|番線|詳細|表示|ログイン|メニュー|アプリ|ホーム$|お知らせ|停留所|バス停|行き$|方面|発$|着$|徒歩|経由|保存|登録|更新|線$|Copyright/;
const TIME = /^\d{1,2}[::]\d{2}$/, KANA = /^[ぁ-ゖァ-ヺー・\s]+$/, LATIN = /^[A-Za-zÀ-ž0-9][\x20-\x7eÀ-ž・’]*$/;
// 停留所名に付いたのりばの記号（-A、[東口9]、(③市場前)、(A-駅方面) など）を外す
function cleanStop(name) {
  let s = name.normalize("NFKC").trim();
  for (let hit = true; hit;) {
    hit = false;
    for (const re of [/\s*-[A-Z]$/, /\s*[[【][^\]】]*[\]】]$/, /(?<=[\]】])\s*\([^()]*\)$/, /\s*\((?:\d[^()]*|[A-Z]\s*[-−ー][^()]*|[^()]*(?:方面|方向|のりば|乗り場|降車場?|乗車場?|始発|から))\)$/]) {
      const t = s.replace(re, ""); if (t && t !== s) { s = t; hit = true; }
    }
  }
  return s;
}
// AIのコピーボタンなどで改行が消えた一覧を、停留所ごとの改行に戻す
function restoreLines(text) {
  text = text.normalize("NFKC").replace(/;/g, "\n");
  const only = () => { const l = text.split(/\r?\n/).filter(l => l.trim() && !/^\s*```/.test(l)); return l.length === 1 && l[0].trim(); };
  // 「1. 中央駅 2. 市役所前…」：1から順に続く番号
  if (only()) {
    let n = 0;
    const numbered = only().replace(/(^|\D)(\d{1,3})(?=[.)])/g, (m, a, b) => +b === n + 1 ? (n++, `${a}\n${b}`) : m);
    if (n > 1) text = numbered;
  }
  // 「名前,よみ,英語 名前,よみ,英語…」：英語のあとに日本語が続く所が切れ目。「21世紀…」「JA…」のように名前の頭に付く数字と大文字は、次の名前に含める
  text = text.replace(/(,\s*[ぁ-ゖァ-ヺー・\s]+,\s*[A-Za-z0-9][^,\n\u3040-\u30ff\u3400-\u9fff々]*?)(?<!,\s*[A-Z0-9]*)\s*(?=(?:[A-Z]+|\d+)?[\u3040-\u30ff\u3400-\u9fff々])/g, "$1\n");
  const one = only();
  if (!one) return text;
  // 「中央駅→市役所前→…」「中央駅、市役所前、…」「中央駅 市役所前 …」
  const cells = (/[,、→|]/.test(one) ? one.split(/\s*[,、→|]\s*/) : one.split(/\s+/)).filter(Boolean);
  if (cells.length < 3 || /[。:]/.test(one) || !cells.every(c => JA.test(c))) return text;
  const pairs = cells.length % 2 === 0 && cells.every((c, i) => KANA.test(c) === (i % 2 === 1));
  return pairs ? cells.map((c, i) => c + (i % 2 ? "\n" : ",")).join("") : cells.join("\n");
}
// 貼り付けた文 → 停留所。1行を1停留所とし、番号・記号・表の罫線などの飾りを外す
function parsePaste(text) {
  const rows = [];
  for (const line of restoreLines(text.replace(/^[\s・]*[①-⑳㉑-㊿]\s*/gm, "")).split(/\r?\n/)) {
    if (/^\s*(?:```|[-*_=|:\s]*$)/.test(line)) continue; // 空行・区切り線・表の罫線
    const heading = /^\s*#/.test(line);
    const l = line.replace(/\s*\?[\s|*]*$/, "").replace(/\*\*|__|`/g, "").replace(/^[\s>|]+/, "").replace(/^(?:\d{1,3}\s*[.):、]\s*|\(\d{1,3}\)\s*|[-*+•・●○◎■□▼▽◆◇→↓]\s*)+/u, "").replace(/(?:\s+\d{1,2}:\d{2})+\s*$/, m => m.trim().replace(/\s+/g, "\t").replace(/^/, "\t"));
    const cells = l.split(/\t|\||,|、|\s*→\s*|\s+[-–—:]\s+|\s*\/\s*|:\s+|\s{2,}/).map(c => c.trim()).filter(c => c && !/^[-–—]+$/.test(c));
    const times = cells.filter(c => TIME.test(c)).length;
    let names = cells.filter(c => !TIME.test(c) && !/^\d+$/.test(c));
    if (!names.length) { if (times && rows.length) rows.at(-1).times += times; continue; }
    const row = { raw: line, ja: "", yomi: "", en: "", times };
    row.ja = names.find(c => JA.test(c)) || names[0];
    names = names.filter(c => c !== row.ja);
    // 「中央駅（ちゅうおうえき）」「中央駅 (Chuo Station)」「中央駅 Chuo Station」
    for (let m; (m = /^(.*\S)\s*\(([^()]+)\)$/.exec(row.ja)) && (KANA.test(m[2]) && /\p{sc=Han}/u.test(m[1]) || /^[A-Za-z].*[a-z]/.test(m[2]) && JA.test(m[1]));) { names.push(m[2]); row.ja = m[1]; }
    const m = /^(.*[^\x00-\x7f])\s+([A-Za-z][\x20-\x7e]*[a-z][\x20-\x7e]*)$/.exec(row.ja);
    if (m) { row.ja = m[1]; names.push(m[2]); }
    row.yomi = toHira(names.find(c => KANA.test(c)) || ""); row.en = names.find(c => LATIN.test(c) && /[A-Za-z]{2}/.test(c)) || "";
    row.ja = cleanStop(row.ja);
    // 前置き・見出し・説明の文は、停留所ではないとみなして消した状態にする
    row.off = heading || !JA.test(row.ja) || /[。!?:]|です|ます|ください|^(?:停留所名?|バス停名?|名称|番号|よみ|読み)$/.test(line.trim().endsWith(":") ? line : row.ja) || row.ja.length > 30 || /^(?:始発停留所|始発時間|終点時間|終点停留所|備考|曜日|方向|Copyright)/.test(row.ja);
    const last = rows.at(-1);
    if (last && last.ja === row.ja && last.off === row.off) last.times += times; else rows.push(row);
  }
  // 時刻付きの表なら、時刻のない停留所は通らないものとして消しておく
  const timed = rows.filter(r => !r.off && r.times).length;
  if (timed > 1 && timed * 4 > rows.length) for (const r of rows) r.off ||= !r.times;
  return rows;
}
const garbled = text => /[^\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Latin}\p{sc=Common}\p{sc=Inherited}]/u.test(text);
const ASK = () => `次のバス路線の停留所を、始発から終点まで順番どおりに、すべて書き出してください。

会社：（ここに会社名を書く）
路線：（ここに路線番号と行き先を書く）

・1行に1停留所ずつ、「停留所名,よみがな（ひらがな）,英語表記;」の形で書く。行の最後には必ず ; を付ける
・全体を1つのコードブロックに入れる
・停留所名は略さず、正式な名前にする
・英語表記は、会社の公式の表記があればそれを使う
・番号・説明・見出しは付けない`;
async function copyAsk() {
  try { await navigator.clipboard.writeText(ASK()); toast("写しました。AIに貼り付けて、会社名と路線を書き足してください"); }
  catch { const t = document.getElementById("paste"); t.value = ASK(); t.select(); toast("自動で写せませんでした。欄に入れた文をコピーしてください"); }
}
function pasteList() {
  const text = document.getElementById("paste").value, rows = parsePaste(text);
  if (garbled(text)) return toast("文字化けしているようです。PDFではなく、別のところから写してください");
  if (!rows.length) return toast("停留所の一覧を貼り付けてください");
  document.getElementById("lines").replaceChildren();
  for (const r of rows) addLine(r.ja, r.off, r);
  const n = rows.filter(r => !r.off).length;
  if (rows.length === 1 && text.trim().length > 20) toast("1停留所しか読み取れませんでした。停留所ごとに改行されているか確かめてください");
  else toast(`${n}停留所を入れました。${n < rows.length ? "停留所でなさそうな行は消してあります" : "間違いがないか確かめてください"}`);
  document.getElementById("addform").scrollIntoView({ behavior: "smooth" });
}
function addLine(text, off, from = {}, after) {
  const d = document.createElement("div");
  d.className = "line" + (off ? " off" : "");
  d.innerHTML = `<input aria-label="停留所名" maxlength="80" value="${esc(text)}"><button type="button" class="btn small" data-act="lineOff">${off ? "戻す" : "消す"}</button><button type="button" class="btn small" data-act="lineAdd" data-v="here" aria-label="この下に停留所を足す">＋</button>`;
  Object.assign(d.dataset, { ja: text, yomi: from.yomi || "", en: from.en || "" });
  after ? after.after(d) : document.getElementById("lines").append(d);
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
    worker = await ocrWorker();
    let n = 0;
    for (const f of files) {
      status(`読み取っています（${++n}/${files.length}枚）`);
      const { data } = await worker.recognize(await forOcr(f));
      if (view !== mine) return;
      for (const l of stopLines(data.text)) { addLine(cleanStop(l), NOT_STOP.test(cleanStop(l))); got++; }
    }
    status(got ? "読み取りました。下の一覧で、停留所でないものを消し、間違いを直してください。" : "停留所名を読み取れませんでした。下の欄に入力してください。");
  } catch { status("読み取れませんでした。電波のよいところでもう一度選ぶか、下の欄に入力してください。"); }
  finally { worker?.terminate(); }
}
// 停留所名に、わかっている英語表記を付ける。前に確かめたものなら確認済みとする
function resolveStop({ ja, yomi = "", en = "", zh = "" }, own = []) {
  const same = [...own, ...routes().flatMap(r => r.stops)].filter(s => s.ja === ja), ok = same.find(s => s.ok);
  zh ||= same.find(s => s.zh && s.zh !== ja)?.zh || ja;
  if (ok) return { ja, yomi: ok.yomi, en: ok.en, zh, ok: true };
  const old = same.find(s => s.yomi) || {};
  yomi ||= old.yomi || "";
  return { ja, yomi, en: en || (yomi && englishFromKana(ja, yomi)) || (noEn(old) ? ja : old.en), zh };
}
const inRow = list => list.filter((s, i) => s.ja !== list[i - 1]?.ja); // 続けて同じ名前（のりば違い）は1つにする
// 路線を登録する。同じ番号・路線名の路線があれば置き換える
function putRoutes(add) {
  const all = new Map(data.routes.map(r => [routeKey(r), r]));
  add = add.map(r => ({ ...r, id: all.get(routeKey(r))?.id || newId() }));
  for (const r of add) all.set(routeKey(r), r);
  const list = [...all.values()];
  if (!storeData({ savedAt: savedAt(), routes: list })) return null;
  trip = newTrip();
  return add;
}
const toDuty = () => onDuty() ? go("duty") : goHome();
function saveRoute(f) {
  const old = view.edit && routes().find(r => r.id === view.edit);
  const list = inRow([...document.querySelectorAll("#lines .line:not(.off)")].map(d => {
    const name = d.querySelector("input").value.trim();
    return name === d.dataset.ja ? { ja: name, yomi: d.dataset.yomi, en: d.dataset.en } : { ja: name }; // 名前を直したら、付いていたよみは使わない
  }).filter(s => s.ja));
  let r = { no: f.no.normalize("NFKC").trim(), ja: f.ja.trim() };
  if (!r.no) return toast("路線番号を入れてください");
  if (list.length < 2) return toast("停留所を2つ以上入れてください");
  r.stops = list.map(s => resolveStop(s, old?.stops));
  const name = routeName(r), dup = routes().find(x => x !== old && sameRoute(x, r));
  if (dup && old) return toast(`「${name}」はほかに登録済みです。番号か路線名を変えてください`);
  if (dup && view.again !== name) { view.again = name; return toast(`「${name}」は登録済みです。置き換えるときは、もう一度押してください`); }
  if (old) {
    r.id = old.id;
    if (!storeData({ savedAt: savedAt(), routes: routes().map(x => x === old ? r : x) })) return;
    trip = newTrip();
  } else if (!(r = putRoutes([r])?.[0])) return;
  if (unsure(r)) { openNames(r.id); toast(`「${name}」を登録しました。よみを確かめてください`); }
  else { old ? go("routes") : toDuty(); toast(`「${name}」を登録しました`); }
}

// エクセルから見つけた路線のうち、選ばれたものを登録する
function saveBook(form) {
  const add = [];
  for (const d of form.querySelectorAll(".book")) {
    const el = n => d.querySelector(`[name=${n}]`);
    if (!el("on").checked) continue;
    const r = { no: el("no").value.normalize("NFKC").trim(), ja: el("ja").value.trim() };
    const stop = msg => { el("no").focus(); toast(msg); };
    if (!r.no) return stop("路線番号を入れてください。登録しない路線は「登録する」を外してください");
    if (add.some(x => sameRoute(x, r))) return stop(`「${routeName(r)}」が2つあります。番号か路線名を変えてください`);
    add.push({ ...r, stops: view.parsed.routes[d.dataset.i].stops.map(s => resolveStop(s)) });
  }
  if (!add.length) return toast("登録する路線を選んでください");
  const again = add.filter(r => data.routes.some(x => sameRoute(x, r)));
  if (again.length && view.again !== again.map(routeName).join()) { view.again = again.map(routeName).join(); return toast(`「${routeName(again[0])}」${again.length > 1 ? `など${again.length}路線` : ""}は登録済みです。置き換えるときは、もう一度押してください`); }
  if (!putRoutes(add)) return;
  toDuty(); toast(`${add.length}路線を登録しました。${add.some(unsure) ? "英語表記を確かめてください" : "乗務する路線を選んでください"}`);
}

// ---------- 保存用URL ----------
// 路線をURLの # より後ろに圧縮して入れる。この部分はサーバーに送られない
const pump = async (bytes, stream, max = Infinity) => {
  const out = []; let n = 0;
  for (const rd = new Blob([bytes]).stream().pipeThrough(stream).getReader(); ;) {
    const { done, value } = await rd.read();
    if (done) return new Uint8Array(await new Blob(out).arrayBuffer());
    if ((n += value.length) > max) throw new Error("size");
    out.push(value);
  }
};
async function packRoutes(list) {
  const json = JSON.stringify(list.map(r => [r.no || "", r.ja || "", r.stops.map(s => [s.ja, s.yomi || "", s.en === s.ja ? "" : s.en || "", s.zh === s.ja ? "" : s.zh || "", s.ok ? 1 : 0])]));
  let b = "";
  for (const x of await pump(new TextEncoder().encode(json), new CompressionStream("deflate-raw"))) b += String.fromCharCode(x);
  return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// 保存用URLに入れられる量。これより多いと、開いた端末の動きが重くなる
const MAX = { routes: 500, stops: 200, all: 20000 };
const tooBig = list => list.length > MAX.routes || list.some(r => r.stops.length > MAX.stops) || list.reduce((n, r) => n + r.stops.length, 0) > MAX.all;
async function unpackRoutes(code) {
  const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const list = JSON.parse(new TextDecoder().decode(await pump(bytes, new DecompressionStream("deflate-raw"), 5e6)));
  const t = (v, n = 80) => typeof v === "string" ? v.trim().slice(0, n) : "";
  const out = list.map(([no, ja, stops]) => ({ no: t(no, 8), ja: t(ja, 40), stops: stops.map(([ja, yomi, en, zh, ok]) => ({ ja: t(ja), yomi: t(yomi), en: t(en) || t(ja), zh: t(zh) || t(ja), ok: ok === 1 && !!t(en) })).filter(s => s.ja) }));
  if (!out.length || out.some(r => r.stops.length < 2)) throw new Error("empty");
  if (tooBig(out)) throw new Error("size");
  return out;
}
async function makeLink() {
  if (tooBig(data.routes)) return toast(`路線が多すぎて、保存用URLにできません（${MAX.routes}路線、1路線${MAX.stops}停留所まで）`);
  const url = `${location.origin}${location.pathname}#r=${await packRoutes(routes())}`, t = document.getElementById("linkurl");
  document.getElementById("link").hidden = false;
  t.value = url;
  document.getElementById("linknote").textContent = `いま登録している${routes().length}路線が入っています。路線を足したり直したりしたら、作り直してください。${url.length > 4000 ? "長いURLなので、途中で切れないメモアプリなどに保存してください。" : ""}`;
  try { await navigator.clipboard.writeText(url); toast("保存用URLをコピーしました。メモなどに貼り付けて残してください"); }
  catch { t.focus(); t.select(); toast("自動でコピーできませんでした。欄のURLをコピーしてください"); }
}
async function openLink(text) {
  const code = /#r=([\w-]+)/.exec(text.replace(/\s/g, ""))?.[1];
  if (!code) return toast("保存用URLを貼り付けてください");
  let list;
  try { list = await unpackRoutes(code); } catch (e) { return toast(e.message === "size" ? "このURLは路線や停留所が多すぎるため、読み込めません" : "保存用URLを読み取れませんでした。途中で切れていないか確かめてください"); }
  const plain = r => JSON.stringify([r.no || "", r.ja || "", r.stops.map(s => [s.ja, s.yomi || "", s.en, s.zh, !!s.ok])]);
  const mine = new Set(data.routes.map(plain));
  if (list.every(r => mine.has(plain(r)))) return toast("このURLの路線は、すべて登録済みです");
  go("restore", { list });
}
// 開いているページのアドレスにも、いまの路線を入れておく（#a=）。ホーム画面やブックマークに追加すると、
// ブラウザとは別の保存場所で開かれたり、保存データが消えたりしても、そこから元に戻せる
let addr = null;
const setAddr = () => { if (addr !== null && !location.hash.startsWith("#r=") && location.hash !== addr) history.replaceState(history.state, "", location.pathname + location.search + addr); };
async function keepAddr() {
  const now = data, code = now.routes.length ? await packRoutes(now.routes).catch(() => "") : "";
  if (now !== data) return; // 待つ間に路線が変わった
  addr = code && code.length < 30000 ? "#a=" + code : "";
  setAddr();
}
async function readHash() {
  const h = location.hash;
  if (h.startsWith("#a=") && !routes().length && !data.savedAt) { // この端末に保存データがないときだけ戻す
    // 他人が作ったURLのこともあるので、中身を見せてから登録する。登録しなくても、アドレスは消さずに残す
    try { return go("restore", { list: await unpackRoutes(h.slice(3)), auto: true }); } catch {}
  }
  if (h.startsWith("#r=")) history.replaceState(history.state, "", location.pathname + location.search);
  await keepAddr();
  if (h.startsWith("#r=")) openLink(h);
}
addEventListener("hashchange", readHash);
const savedAt = () => new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric" });

// ---------- 英語表記の確認 ----------
const noEn = o => !o.en || (o.en === o.ja && JA.test(o.ja));
function openNames(rid) {
  go("names", { rid });
  const mine = view, left = [...document.querySelectorAll("[data-stop]")].filter(d => !d.querySelector("[name=yomi]").value);
  if (!left.length) return;
  const status = t => { if (view === mine) document.getElementById("namestat").textContent = t; };
  status("よみを入れています。");
  onDict = n => status(`よみの辞書を受信しています（${n}%）。初回だけ約18MBを受信するので、Wi-Fiをおすすめします。待たずに、自分でひらがなを入れても構いません。`);
  loadTokenizer().then(tk => {
    if (view !== mine) return;
    for (const d of left) {
      const y = d.querySelector("[name=yomi]"), en = d.querySelector("[name=en]");
      if (!y.value) y.value = guessYomi(d.dataset.stop, tk);
      if (!en.value) en.value = englishFromKana(d.dataset.stop, y.value);
    }
    const none = left.filter(d => !d.querySelector("[name=yomi]").value).length;
    status(`よみを自動で入れました。地名は間違いやすいので、よく確かめてください。${none ? `${none}件は読めなかったので、ひらがなで入れてください。` : ""}`);
  }).catch(() => status("よみを自動で入れられませんでした。ひらがなで入れてください。英語表記は自動で作ります。"));
}
function saveNames(form) {
  const v = new Map([...form.querySelectorAll("[data-stop]")].map(d => [d.dataset.stop, { yomi: d.querySelector("[name=yomi]").value.trim(), en: d.querySelector("[name=en]").value.trim() }]));
  const bad = [...v.values()].filter(x => !x.en || JA.test(x.en)).length;
  // 同じ名前の停留所は、ほかの路線の分もまとめて確認済みにする
  const list = routes().map(r => ({ ...r, stops: r.stops.map(s => { const x = v.get(s.ja); return !x ? s : !x.en || JA.test(x.en) ? { ...s, yomi: x.yomi, ok: false } : { ...s, ...x, ok: true }; }) }));
  if (!storeData({ ...data, routes: list })) return;
  if (bad) { render(); return toast(`${bad}件は英語表記がありません。よみをひらがなで入れてください`); }
  toDuty(); toast("英語表記を登録しました");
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
  pickAll: v => { for (const c of document.querySelectorAll("#bookform [name=on]")) c.checked = !!v; },
  routes: () => go("routes"),
  delRoute: v => {
    if (view.del !== v) { view.del = v; return render(true); }
    if (!storeData({ ...data, routes: routes().filter(r => r.id !== v) })) return;
    conf.recent = conf.recent.filter(x => x !== v); saveConf();
    if (conf.route === v) resetDuty();
    view.del = null; render(true); toast("路線を削除しました");
  },
  makeLink, readLink: () => openLink(document.getElementById("linkin").value),
  saveLink: () => { if (putRoutes(view.list)) { toDuty(); toast("登録しました"); } },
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
  add: v => { go("add", { mode: v }); if (v === "paste") document.getElementById("paste").focus({ preventScroll: true }); },
  edit: v => { trip = newTrip(); go("add", { edit: v }); for (const s of routes().find(r => r.id === v).stops) addLine(s.ja, false, s); },
  paste: pasteList, copyAsk,
  names: v => openNames(v),
  free: () => { conf.route = "free"; conf.duty = today(); trip = newTrip(); lang = "both"; saveConf(); goHome(); },
  lineAdd: (v, b) => addLine("", false, {}, v && b.parentNode).focus(),
  lineOff: (_, b) => { b.textContent = b.parentNode.classList.toggle("off") ? "戻す" : "消す"; },
  num: v => { const n = view.num || ""; view.num = v === "⌫" ? n.slice(0, -1) : (n + v).replace(/^0+/, "").slice(0, 3); render(true); $app.querySelector(`[data-act="num"][data-v="${v}"]`).focus({ preventScroll: true }); },
  ticket: () => { trip.ticket = +view.num; const p = phrase("ticket"); go("result", { q: p.ja, text: `${trip.ticket}番`, from: p.id, next: trip.adult === null ? ["people"] : [] }); },
  noTicket: () => { trip.ticket = 0; const p = phrase("ticket"); go("result", { q: p.ja, text: "整理券を持っていません", from: p.id, next: conf.route === "free" ? [] : ["board"] }); },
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
document.addEventListener("toggle", e => { if (e.target.matches("details") && view.name === "home") moreOpen = e.target.open; }, true);
document.addEventListener("change", e => {
  const k = e.target.dataset.ch, v = e.target.value;
  if (!k) return;
  if (k === "file") return readFile(e.target.files[0]);
  if (k === "shots") return readShots(e.target.files);
  conf[k] = !!v; saveConf();
  render(true);
});
document.addEventListener("submit", e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === "nameform") return saveNames(e.target);
  if (e.target.id === "addform") return saveRoute(f);
  if (e.target.id === "bookform") return saveBook(e.target);
});
document.addEventListener("input", e => {
  const stop = e.target.name === "yomi" && e.target.closest("[data-stop]");
  if (stop) { stop.querySelector("[name=en]").value = englishFromKana(stop.dataset.stop, e.target.value); return; }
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
readHash();
