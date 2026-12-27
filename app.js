"use strict";
const $app = document.getElementById("app");
const LANGS = { en: { tag: "en", voice: "en-US", tr: "en", g: "en", name: "English" },
                zh: { tag: "zh-Hans", voice: "zh-CN", tr: "zh", g: "zh-CN", name: "中文" } };

// ---------- 状態 ----------
let imported = [];
try { imported = JSON.parse(localStorage.getItem("bus-kaiwa-companies") || "[]"); } catch {}
const companies = () => [SAMPLE, ...imported];
let conf = { company: SAMPLE.id, route: "", reverse: false, ic: false, flat: {}, fav: [], duty: "", recent: [] };
try { conf = { ...conf, ...JSON.parse(localStorage.getItem("bus-kaiwa") || "{}") }; } catch {}
const company = () => companies().find(c => c.id === conf.company) || SAMPLE;
const routes = () => company().routes;
if (company() === SAMPLE) conf.company = SAMPLE.id;
if (!routes().some(r => r.id === conf.route)) conf.route = routes()[0].id;
const saveConf = () => { try { localStorage.setItem("bus-kaiwa", JSON.stringify(conf)); } catch {} };

// route: お客様が別の路線を選んだときだけ入る（乗務員の設定は変えない）
const newTrip = () => ({ route: null, board: null, alight: null, adult: null, child: 0 });
// 乗務日。深夜便の途中で切り替わらないよう、午前3時で日付を変える
const today = () => new Date(Date.now() - 3 * 36e5).toLocaleDateString("sv");
const onDuty = () => conf.duty === today();
const root = () => onDuty() ? "home" : "duty";
const tripEmpty = () => trip.board === null && trip.alight === null && trip.adult === null;

let lang = "both";
let trip = newTrip();
let view = { name: root() };

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const langs = () => lang === "both" ? ["en", "zh"] : [lang];
const crewRoute = () => routes().find(r => r.id === conf.route);
const route = () => routes().find(r => r.id === (trip.route ?? conf.route));
const stops = (r = route()) => conf.reverse ? [...r.stops].reverse() : r.stops;
// 均一運賃の金額。距離制の路線は 0
const flatOf = (r = route()) => conf.flat[r.id] ?? r.flat ?? 0;
const usable = p => !(p.distanceOnly && flatOf());
const phrase = id => {
  const p = PHRASES.find(x => x.id === id);
  return p.accepted && conf.ic ? { ...p, ...p.accepted, next: [] } : p;
};
const yen = n => Number(n).toLocaleString("ja-JP");
const tr = o => `<span class="two">${langs().map(l => `<span lang="${LANGS[l].tag}">${esc(o[l])}</span>`).join("")}</span>`;
const inline = o => langs().map(l => `<span lang="${LANGS[l].tag}">${esc(o[l])}</span>`).join(" / ");

function fare() {
  const flat = flatOf();
  if (trip.adult === null || (!flat && (trip.board === null || trip.alight === null))) return null;
  const r = route(), n = r.stops.length;
  const [a, b] = conf.reverse ? [n - 1 - trip.alight, n - 1 - trip.board] : [trip.board, trip.alight];
  const adult = flat || (r.grid ? r.grid[a][b] : r.steps?.[b - a - 1]);
  if (!adult) return null; // 運賃表に金額がない
  const child = Math[company().childDown ? "floor" : "ceil"](adult / 20) * 10;
  return { adult, child, total: adult * trip.adult + child * trip.child };
}

// ---------- 画面の部品 ----------
const ICON = {
  mic: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
};
const seg = labels => `<div class="seg" role="group" aria-label="お客様の言語">${["both", "en", "zh"].map(l =>
  `<button data-act="lang" data-v="${l}" aria-pressed="${lang === l}">${labels[l]}</button>`).join("")}</div>`;
const back = `<button class="btn small" data-act="home">戻る</button>`;
const crewBar = title => `<header class="bar"><h1 tabindex="-1">${title}</h1>${back}</header>`;
const PAD = { id: "pad", group: "tell", label: "運賃を伝える （金額を入力）" };
const item = id => id === "pad" ? PAD : phrase(id);
const label = id => item(id).label.split(" ").map(w => `<span>${esc(w)}</span>`).join("");
const tile = id => `<button class="tile ${item(id).group}" data-act="${id === "pad" ? "pad" : "show"}" data-v="${id}">${label(id)}</button>`;

const tells = more => PHRASES.filter(p => p.group === "tell" && !p.more === !more && usable(p)).map(p => tile(p.id)).join("");
let moreOpen = false;
const norm = s => s.normalize("NFKC").toLowerCase().replace(/\s/g, "");
const favs = () => conf.fav.filter(id => id === "pad" || PHRASES.some(p => p.id === id && usable(p)));

function tripCard() {
  if (tripEmpty()) return "";
  const f = fare(), s = stops();
  return `<section class="trip"><h2 style="margin:0">今回のお客様</h2><dl>
    ${route() !== crewRoute() ? `<dt>路線</dt><dd>${esc(route().ja)}（設定と違う路線）</dd>` : ""}
    ${flatOf() ? `<dt>運賃</dt><dd>均一 ${yen(flatOf())}円</dd>` : `<dt>乗車</dt><dd>${trip.board === null ? "まだ聞いていません" : esc(s[trip.board].ja)}</dd>`}
    <dt>降車</dt><dd><select data-ch="alight" aria-label="降車する停留所"><option value="">選んでください</option>${s.map((x, i) =>
      i > (trip.board ?? 0) ? `<option value="${i}" ${trip.alight === i ? "selected" : ""}>${esc(x.ja)}</option>` : "").join("")}</select></dd>
    <dt>人数</dt><dd>${trip.adult === null ? "まだ聞いていません" : `大人${trip.adult}人・子ども${trip.child}人`}</dd>
    ${f ? `<dt>合計</dt><dd class="sum">${yen(f.total)}円</dd>` : ""}</dl>
    ${!f && trip.adult !== null && trip.alight !== null && (flatOf() || trip.board !== null) ? `<p>この区間の金額は登録されていません。</p><button class="btn main wide" data-act="pad">金額を入力する</button>` : ""}
    ${f ? `<button class="btn main wide" data-act="fare">金額をお客様に見せる</button>` : ""}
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
  home: () => `<div class="crew"><header class="bar"><h1 tabindex="-1"><small>${company() === SAMPLE ? "" : `${esc(company().name)}　`}${esc(crewRoute().ja)}</small>${esc(stops(crewRoute()).at(-1).ja)} 行き</h1>
      <button class="btn small" data-act="duty">路線を変える</button></header>
    <section><h2>お客様の言語</h2>${seg({ both: "両方", en: "英語", zh: "中国語" })}</section>
    ${tripCard()}
    <section><div class="row"><h2>よく使う</h2>${favs().length ? `<button class="btn small" data-act="favEdit">選び直す</button>` : ""}</div>
      ${favs().length ? `<div class="tiles">${favs().map(tile).join("")}</div>` : `<button class="btn wide" data-act="favEdit">よく使う質問を登録する</button>`}</section>
    <section><h2>聞く</h2><div class="tiles">${PHRASES.filter(p => p.group === "ask" && usable(p)).map(p => tile(p.id)).join("")}</div></section>
    <section><h2>伝える</h2><div class="tiles">${tile("pad")}${tells(false)}</div>
      <details ${moreOpen ? "open" : ""}><summary>ほかの案内</summary><div class="tiles">${tells(true)}</div></details></section>
    <button class="btn wide" data-act="crewTalk">${ICON.mic}自由に話す・入力する</button>
    <p class="note">必ず停車中に操作してください。${company() === SAMPLE ? "いまの路線・停留所・運賃は架空の見本です。" : ""}</p></div>`,

  duty: () => {
    const c = company(), rs = c.routes;
    const card = r => {
      const s = r.stops, loop = s[0].ja === s.at(-1).ja && s.length > 2;
      const btn = (rev, to) => `<button class="btn" data-act="start" data-v="${esc(r.id)}" data-rev="${rev}">${esc(to)}</button>`;
      return `<li class="trip" data-find="${esc(norm([r.ja, ...s.map(x => x.ja)].join(" ")))}"><h2>${esc(r.ja)}</h2><div class="dirs">${loop
        ? btn("", s[1].ja + " 方面") + btn("1", s.at(-2).ja + " 方面") : btn("", s.at(-1).ja + " 行き") + btn("1", s[0].ja + " 行き")}</div></li>`;
    };
    const recent = rs.length > 5 ? conf.recent.map(id => rs.find(r => r.id === id)).filter(Boolean) : [];
    return `<div class="crew"><header class="bar"><h1 tabindex="-1"><small>${esc(c.name)}</small>乗務する路線を選ぶ</h1>${onDuty() ? back : ""}</header>
    ${c === SAMPLE ? `<section class="trip"><h2>はじめに、自社の路線を入れてください</h2><p>会社から配られたExcelファイルを読み込むと、全路線が使えるようになります。最初の一度だけです。</p><button class="btn main wide" data-act="importer">ファイルを読み込む</button></section>` : ""}
    ${rs.length > 5 ? `<label>路線名・停留所名でさがす<input type="search" id="find" autocomplete="off"></label>` : ""}
    ${recent.length ? `<section id="recent"><h2>最近乗務した路線</h2><ul class="routes">${recent.map(card).join("")}</ul></section>` : ""}
    <section>${recent.length ? "<h2>すべての路線</h2>" : ""}<ul class="routes" id="routes">${rs.map(card).join("")}</ul><p id="none" hidden>見つかりません。別の言葉でさがしてください。</p></section>
    ${onDuty() ? `<button class="btn wide" data-act="endDuty">今日の乗務を終える</button>` : ""}
    <button class="btn wide" data-act="setup">設定</button>
    <p class="note">${c === SAMPLE ? "いまの路線・停留所・運賃は架空の見本です。" : c.savedAt ? `路線データ：${esc(c.savedAt)}に読み込み` : ""}</p></div>`;
  },

  setup: () => { const c = company(); return `<div class="crew">${crewBar("設定")}
    <label>バス会社<select data-ch="company">${companies().map(x => `<option value="${esc(x.id)}" ${x === c ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
    ${c === SAMPLE ? "" : `<button class="btn wide" data-act="delCompany">${view.del ? "本当に削除する" : "この会社をこのスマホから削除"}</button>`}
    <button class="btn wide" data-act="importer">${c === SAMPLE ? "自社の路線を読み込む" : "新しい路線データに入れ替える"}</button>
    <label>路線<select data-ch="route">${routes().map(r => `<option value="${esc(r.id)}" ${r.id === conf.route ? "selected" : ""}>${esc(r.ja)}</option>`).join("")}</select></label>
    <label>この路線の運賃<select data-ch="flat">${crewRoute().steps || crewRoute().grid ? `<option value="">乗った距離で変わる</option>` : ""}<option value="1" ${flatOf(crewRoute()) ? "selected" : ""}>均一</option></select></label>
    ${flatOf(crewRoute()) ? `<label>均一運賃（大人・円）<input data-ch="price" type="number" inputmode="numeric" min="10" max="9990" step="10" value="${flatOf(crewRoute())}"></label>` : ""}
    <label>Suica・ICOCAなどのICカード<select data-ch="ic"><option value="">使えない</option><option value="1" ${conf.ic ? "selected" : ""}>使える</option></select></label>
    <button class="btn main wide" data-act="home">これで決定</button></div>`; },

  favEdit: () => `<div class="crew">${crewBar("よく使う質問を選ぶ")}<p>押すと登録、もう一度押すと外れます。登録した順に一覧の上に並びます。</p>
    <div class="stack">${["pad", ...PHRASES.map(p => p.id)].sort((a, b) => (item(a).group === "tell") - (item(b).group === "tell")).map(id => { const n = conf.fav.indexOf(id) + 1;
      return `<button class="fav" data-act="fav" data-v="${id}" aria-pressed="${!!n}"><b>${n || ""}</b><span>${label(id)}</span><small>${n ? "登録中" : "登録する"}</small></button>`; }).join("")}</div>
    <button class="btn main wide" data-act="home">これで決定</button></div>`,

  importer: () => {
    const p = view.parsed, bad = p?.errors.length, kind = r => r.flat ? `均一 ${yen(r.flat)}円` : r.grid ? "運賃表で計算" : "区間数で計算";
    const list = a => `<ul>${a.slice(0, 20).map(x => `<li>${esc(x)}</li>`).join("")}${a.length > 20 ? `<li>ほか${a.length - 20}件</li>` : ""}</ul>`;
    return `<div class="crew">${crewBar("バス会社の路線を登録")}
    ${p && !bad ? `<section class="trip"><h2>この内容で登録しますか</h2><p><strong>${esc(p.company.name)}</strong>　${p.company.routes.length}路線　ICカード${p.company.ic ? "使える" : "使えない"}</p>
      <ul>${p.company.routes.map(r => `<li>${esc(r.ja)}：${r.stops.length}停留所、${kind(r)}</li>`).join("")}</ul>
      ${p.warns.length ? `<div><strong>確認してください</strong>${list(p.warns)}</div>` : ""}
      ${imported.some(c => c.id === p.company.id) ? `<p><strong>登録済みの同じ会社のデータを置き換えます。</strong></p>` : ""}
      <button class="btn main wide" data-act="saveCompany">この内容で登録する</button></section>` : ""}
    ${bad ? `<section class="trip error"><h2>登録できませんでした</h2><p>次のところを直して、もう一度選んでください。</p>${list(p.errors)}</section>` : ""}
    <section class="trip"><h2>${p ? "別のファイルを選ぶ" : "乗務員の方：配られたファイルを選ぶ"}</h2>
      <label>Excelファイル（.xlsx）<input type="file" data-ch="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <p class="note">ファイルはこの端末の中だけで読み取り、外部には送信しません。</p></section>
    ${!p ? `<section class="trip"><h2>本部の方：路線の表を作る</h2><p>全路線の停留所と運賃を、1つのExcelにまとめて書きます。このページで読み込んで間違いがないか確かめてから、乗務員に配ってください。</p>
      <a class="btn wide" href="template.xlsx" download="路線登録ひな形.xlsx">Excelのひな形を受け取る</a></section>` : ""}</div>`;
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
    // 停留所：路線のプルダウン → 停留所の一覧
    const from = p.type === "alight" ? (trip.board ?? 0) + 1 : 0;
    const to = p.type === "board" ? stops().length - 2 : stops().length - 1;
    return pax(p, `<label><span>${inline(UI.route)}</span><select data-ch="paxRoute">${routes().map(r =>
        `<option value="${esc(r.id)}" ${r.id === route().id ? "selected" : ""}>${esc([...langs().map(l => r[l]), r.ja].join(" / "))}</option>`).join("")}</select></label>
      <ul class="stops">${stops().map((s, i) => i < from || i > to ? "" : `<li><button data-act="stop" data-v="${i}"><span class="two">${langs().map(l =>
        `<span lang="${LANGS[l].tag}">${esc(s[l])}</span>`).join("")}</span><small lang="ja">${esc(s.ja)}</small></button></li>`).join("")}</ul>
      <button class="opt plain" data-act="ack" data-v="dontKnow">${tr(UI.dontKnow)}</button>${otherBtn()}`);
  },

  // お客様の回答を乗務員に日本語で見せる
  result: () => `<div class="crew">${crewBar("お客様の回答")}
    <div class="answer ${view.urgent ? "urgent" : ""}"><p>${esc(view.q)}</p><h1>${esc(view.text)}</h1></div>
    ${view.src ? `<p class="note">原文：<span lang="${LANGS[view.srcLang].tag}">${esc(view.src)}</span></p>` : ""}
    ${view.google ? `<a class="btn main wide" target="_blank" rel="noopener noreferrer" href="${esc(view.google)}">Google翻訳で開く</a>` : ""}
    ${view.next?.length ? `<section class="stack"><h2 style="margin:0">次の操作</h2>${view.next.map(id =>
      `<button class="btn ${fare() ? "" : "main"} wide" data-act="show" data-v="${id}">${esc(phrase(id).label)}</button>`).join("")}</section>` : ""}
    ${tripCard()}
    ${view.from ? `<button class="btn wide" data-act="show" data-v="${view.from}">もう一度見せる</button>` : ""}</div>`,

  pad: () => `<div class="crew">${crewBar("運賃を入力")}<div class="amount">${yen(view.amount)}円</div>
    <div class="pad">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "消す", "0", "00"].map(k => `<button class="btn" data-act="key" data-v="${k}">${k}</button>`).join("")}</div>
    <button class="btn main wide" data-act="fareManual" ${view.amount ? "" : "disabled"}>お客様に見せる</button></div>`,

  fare: () => {
    const f = view.manual ? null : fare(), line = (k, n, y) => n ? `<div>${inline(UI[k])} ${n} × ¥${yen(y)}</div>` : "";
    return pax(UI.total, `<div class="yen">¥${yen(view.manual || f.total)}</div>
      ${f ? `<div class="break">${line("adult", trip.adult, f.adult)}${line("child", trip.child, f.child)}</div>` : ""}
      <div class="break"><strong>${tr(conf.ic ? UI.cashIc : UI.cash)}</strong></div>${ackBtns()}`);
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
  conf.company = id; conf.route = routes()[0].id; conf.reverse = false; conf.ic = company().ic;
  trip = newTrip(); saveConf();
}
function storeCompanies(list) {
  try { localStorage.setItem("bus-kaiwa-companies", JSON.stringify(list)); }
  catch { toast("端末の空き容量が足りず、登録できませんでした"); return false; }
  imported = list; return true;
}
async function readFile(file) {
  if (!file) return;
  const mine = view, parsed = await loadBook(file);
  if (view === mine) go("importer", { parsed });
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
    conf.route = v; conf.reverse = !!b.dataset.rev; conf.duty = today();
    conf.recent = [v, ...conf.recent.filter(x => x !== v)].slice(0, 3);
    trip = newTrip(); lang = "both"; saveConf(); goHome();
  },
  endDuty: () => { conf.duty = ""; trip = newTrip(); lang = "both"; saveConf(); goHome(); },
  saveCompany: () => {
    const c = { ...view.parsed.company, savedAt: new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric" }) };
    if (!storeCompanies([...imported.filter(x => x.id !== c.id), c])) return;
    for (const r of c.routes) delete conf.flat[r.id]; // 前に手で変えた均一運賃より新しい表を優先
    useCompany(c.id); conf.duty = ""; saveConf();
    goHome(); toast("読み込みました。乗務する路線を選んでください");
  },
  delCompany: () => {
    if (!view.del) { view.del = true; return render(true); }
    const c = company();
    if (!storeCompanies(imported.filter(x => x !== c))) return;
    useCompany(SAMPLE.id); conf.duty = ""; saveConf(); view.del = null; render(true); toast(`${c.name}を削除しました`);
  },
  show: v => go("show", { id: v }),
  pad: () => go("pad", { amount: 0 }),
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
  key: v => { view.amount = v === "消す" ? Math.floor(view.amount / 10) : Math.min(+(view.amount + v), 99999); render(true); },
  fareManual: () => go("fare", { manual: view.amount }),
  fare: () => go("fare"),
  count: (v, b) => { const k = b.dataset.k; view.n[k] = Math.min(99, Math.max(0, view.n[k] + +v)); render(true); $app.querySelector(`[data-k="${k}"][data-v="${v}"]:not(:disabled)`)?.focus(); },
  people: () => {
    trip.adult = view.n.adult; trip.child = view.n.child;
    const p = phrase("people");
    go("result", { q: p.ja, text: `大人${trip.adult}人・子ども${trip.child}人`, from: p.id, next: !flatOf() && trip.board === null ? ["board"] : p.next });
  },
  stop: v => {
    const p = phrase(view.id), i = +v;
    trip[p.type] = i;
    if (p.type === "board" && trip.alight !== null && trip.alight <= i) trip.alight = null;
    go("result", { q: p.ja, text: stops()[i].ja + (p.type === "board" ? " から" : " まで"), from: p.id, next: trip.adult === null ? p.next : !flatOf() && trip.board === null ? ["board"] : [] });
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
  if (!k) return;
  if (k === "file") return readFile(e.target.files[0]);
  if (k === "company") { useCompany(v); conf.duty = ""; view.del = null; saveConf(); return render(true); }
  if (k === "alight") trip.alight = v === "" ? null : +v;
  else if (k === "flat") { conf.flat[conf.route] = v ? crewRoute().flat || 200 : 0; saveConf(); }
  else if (k === "price") {
    const n = Math.round(+v / 10) * 10;
    if (n >= 10 && n <= 9990) { conf.flat[conf.route] = n; saveConf(); } else toast("10〜9990円で入力してください");
  }
  else if (k === "paxRoute") { trip.route = v === conf.route ? null : v; trip.board = trip.alight = null; }
  else {
    conf[k] = k === "route" ? v : !!v; saveConf();
    if (k !== "ic") trip.route = trip.board = trip.alight = null; // 路線や向きが変わると停留所は選び直し
  }
  render(true);
});
document.addEventListener("input", e => {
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
