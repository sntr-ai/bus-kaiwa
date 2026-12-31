// 紹介ページ（phrases.html）と使い方のページ（guide.html）を作る。紹介ページの文は data.js から取る。data.js を直したら `node make-phrases.cjs` を実行する
const fs = require("fs"), path = require("path");
const at = f => path.join(__dirname, f);
const { wrapText } = require("./wrap-ja.js");
// 本文の日本語に <wbr>（改行してよい位置）を入れる。段落は単語、見出しと短い文は文節で切る。英語・中国語・絵・題名には入れない
const wrapHtml = html => {
  let skip = "", p = false, b = false;
  return html.split(/(<[^>]+>)/).map(x => {
    if (x[0] === "<") {
      const m = x.match(/^<(\/?)(\w+)/);
      if (!m) return x;
      if (/^(p|dd|figcaption)$/.test(m[2])) p = !m[1]; if (m[2] === "b") b = !m[1];
      if (skip) { if (m[1] && m[2] === skip) skip = ""; }
      else if (!m[1] && (/^(head|svg|script|code)$/.test(m[2]) || /lang="(en|zh-Hans)"/.test(x))) skip = m[2];
      return x;
    }
    return skip ? x : wrapText(x, p && !b);
  }).join("");
};
const write = (f, html) => fs.writeFileSync(at(f), wrapHtml(html));
const { PHRASES } = new Function(fs.readFileSync(at("data.js"), "utf8") + ";return { PHRASES };")();
const SITE = "https://bus-kaiwa.vercel.app/", NAME = "バス乗務員用英中会話ボード";
const KOMA = [ // 4コマの言葉と、絵の説明。絵は make-koma.cjs で作る
  ["外国語で尋ねられても、分からない。", "お客様がクレジットカードを手に外国語で尋ね、運転士が困っている"],
  ["日本語で答えても、伝わらない。", "運転士が日本語でカードは使えないと答えるが、お客様に伝わらない"],
  ["後ろには列。時間だけが過ぎていく。", "後ろに降りたい乗客が並び、時計の針が進んでいく"],
  ["画面を見せれば、伝わる。", "運転士がスマホの画面を見せ、お客様が笑顔で応じる"]];
const CHANGE = [ // 困りごと → 会話ボードを使うとどうなるか
  ["言葉が通じない。", "英語と中国語の画面を見せて伝えられます。"],
  ["お客様の答えが聞き取れない。", "お客様が画面を押すと、答えが日本語で出ます。"],
  ["運賃の説明に手間取る。", "人数と運賃から合計を計算し、金額を見せられます。"],
  ["会社や路線で案内が違う。", "支払い方法と停留所を、自分の路線に合わせられます。"]];
const TITLE = `バスの接客で使う英語・中国語フレーズ｜${NAME}`;

// 載せる文。よく使うものだけに絞る（すべての文はアプリにある）
const PICKS = ["board", "alight", "change", "ic", "taketicket", "sit"];
// 動画の章。時刻は編集した動画に合わせる（demo.json）
const demo = JSON.parse(fs.readFileSync(at("demo.json"), "utf8"));
const CHAPTERS = [
  ["会社に合わせる", "ICカードやQRコード決済など、使える支払い方法を選びます。案内の文も変わります。"],
  ["路線を登録する", "停留所の一覧を貼り付けます。会社のエクセルの表も使えます。英語表記は、よみから自動で作ります。"],
  ["行き先を選ぶ", "登録した路線から、これから乗務する行き先を選びます。"],
  ["よく使う質問を並べる", "自分がよく使う質問や案内を、上にまとめられます。"],
  ["お客様に答えてもらう", "お客様は停留所を押すだけです。答えは日本語で出ます。"],
  ["運賃を伝える", "人数と運賃から合計を計算し、画面で見せます。"],
];
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CASH = { ja: "現金", en: "cash", zh: "现金" };
const say = (p, l) => esc(p[l].replace("{pay}", CASH[l]));
const nb = s => s.replace(/[\d,]+-yen/g, "<span>$&</span>"); // 金額の途中で改行させない
const get = id => { const p = PHRASES.find(x => x.id === id); if (!p) throw new Error("data.js にない文です: " + id); return p; };
const one = p => `<article id="p-${p.id}">
<h3>${say(p, "ja")}</h3>
<div class="say"><p lang="en">${nb(say(p, "en"))}</p><p lang="zh-Hans">${say(p, "zh")}</p></div>
<button type="button" data-show="p-${p.id}" aria-label="「${say(p, "ja")}」を大きく見せる" hidden>見せる</button>
</article>`;
const USE = c => `<a class="push${c}" href="./"><span>会話ボードを使う</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7"/></svg></a>`;

// 画面の下端に出すバー。本文に重ねず、ページの終わりに同じ高さの余白を取る（bar.js で出し入れする）
const BAR = `<div class="bar"><div class="in">${USE("")}<button type="button" class="top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V4M5 11l7-7 7 7"/></svg>先頭へ</button></div></div>`;

const DESC = "バスの接客で使う英語・中国語（簡体字）を、スマホの画面で見せて伝える、バス運転士・乗務員のための無料ツールです。両替、ICカード、乗った場所、行き先、整理券などに対応。停留所はAIが作った一覧を貼り付けて登録できます。";
const DEMO = [["change", "両替を お願いします"], ["alight", "どこまで 行きますか"], ["ic", "ICカードは 使えません"], ["sit", "座るか つかまってください"]];
const first = get(DEMO[0][0]);

write("phrases.html", `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b4a9b">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<link rel="canonical" href="${SITE}phrases.html">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}phrases.html">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="phrases.css">
</head>
<body>
<header class="hero"><div class="in">
<div class="lead">
<h1><span>バス乗務員用</span><span>英中会話ボード</span></h1>
<p class="sub">バス運転士・乗務員のための無料ツール</p>
<p><b>バスの接客で使う英語・中国語フレーズ</b>画面を見せるだけで伝わります。中国語は簡体字です。支払い方法や停留所は、自分の会社と路線に合わせられます。</p>
<div class="go">${USE("")}<a class="plate" href="guide.html"><span>使い方を見る</span></a><a class="more" href="#fit"><span>動画を見る</span></a></div>
<p class="fine">登録不要。必ず停車中に操作してください。</p>
</div>
<div class="demo">
<div class="picks" hidden><p>押すと、お客様に見せる画面が変わります。</p>
${DEMO.map(([id, t], i) => `<button type="button" data-demo="p-${id}" aria-pressed="${!i}">${t.split(" ").map(w => `<span>${w}</span>`).join("")}</button>`).join("\n")}</div>
<div class="phone"><div class="screen" aria-live="polite">
<div class="msg"><p lang="en">${say(first, "en")}</p><p lang="zh-Hans">${say(first, "zh")}</p><p>${say(first, "ja")}</p></div>
</div></div>
</div>
</div></header>
<section class="koma"><div class="in">
<h2>こんなこと、ありませんか。</h2>
<ol>${KOMA.map(([t, alt], i) => `<li><img src="koma-${i + 1}.svg" width="400" height="400" alt="${alt}"><p>${t}</p></li>`).join("\n")}</ol>
</div></section>
<section class="about" id="fit"><div class="in">
<video controls muted playsinline preload="none" poster="demo.jpg" width="720" height="1280" aria-label="会話ボードの操作を録画した動画。音声なし、日本語字幕つき"><source src="demo.mp4" type="video/mp4"></video>
<div class="fit">
<h2>自分の会社と路線に合わせて使えます。</h2>
<p>実際に操作した${Math.round(demo.sec)}秒の動画です。<span class="js" hidden>項目を押すと、その場面から見られます。</span></p>
<ol>${CHAPTERS.map(([t, d], i) => `<li data-t="${demo.at[i]}"><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol>
${USE("")}
<p class="fine">音声なし、約${demo.mb}MB。路線と停留所は架空の例です。英語表記を自動で作るときは、初回だけ約18MBのデータを受信します。</p>
</div>
</div></section>
<section class="scene"><div class="in">
<figure><img src="photo.jpg" width="1440" height="960" loading="lazy" alt="停車中のバスで、運転士がスマホの会話ボードを見せ、カードを持ったお客様が笑顔で画面を読んでいる"><figcaption>イメージ画像（AIで作成）。画面は実際の会話ボードです。</figcaption></figure>
<div><h2>会話ボードで、変わること</h2>
<dl class="change">${CHANGE.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("\n")}</dl></div>
</div></section>
<section class="ready"><div class="in">
<h2>準備は最初の1回だけです。</h2>
<p>支払い方法を選び、停留所を登録します。停留所は、AIが作った一覧を貼るだけです。次からは、行き先を選ぶだけで始められます。</p>
<div class="go">${USE("")}<a class="plate" href="guide.html"><span>使い方を見る</span></a></div>
</div></section>
<section class="words" id="phrases"><div class="in">
<h2 class="sign">よく使う英語・中国語フレーズ</h2>
<div class="cards">
${PICKS.map(get).map(one).join("\n")}
</div>
<p>ほかにも、運賃の支払い、整理券の番号、体調の確認などの表現が、会話ボードに入っています。</p>
</div></section>
<footer><div class="in">
<h2>ご利用の前に</h2>
<dl>
<div><dt>必ず停車中に操作してください。</dt><dd>走行中は使わないでください。</dd></div>
<div><dt>会社の決まりに合わせて使ってください。</dt><dd>支払い方法や両替は会社により異なります。翻訳に誤りがあることもあります。</dd></div>
<div><dt>個人が作った試作版です。</dt><dd>バス会社の公式アプリではありません。利用によって生じた損害について、作者は一切の責任を負いません。</dd></div>
</dl>
</div></footer>
${BAR}
<dialog id="show" aria-label="お客様に見せる画面"><button type="button" id="close">閉じる</button><div class="msg"></div></dialog>
<script src="bar.js"></script>
<script src="phrases.js"></script>
</body>
</html>
`);
const { SPRITE, part } = require("./bus-parts.cjs");
// ---- 使い方のページ（guide.html）。画面の写真 guide-1〜6.webp の番号と、項目の番号をそろえる ----
const STEPS = [
  [1, "支払い方法を選ぶ", 1729, "はじめて開いたときの画面です。", [
    ["はじめに押す", [["1", "支払い方法を選ぶ", "ICカードなどを「使える」「使えない」から選び、「これで決定」を押します。"]]],
    ["次に押す", [["2", "コピペで入れる：おすすめ", "停留所の一覧を貼り付けます。会社に停留所の表があれば、「エクセルで入れる」を押して、表のファイルを選んでも登録できます。"]]],
    ["スマホを替えたとき", [["3", "保存用URLから路線を戻す", "前のスマホで登録した路線を移します。"]]]]],
  [2, "路線を登録する", 2537, "「コピペで入れる」を押したときの画面です。", [
    ["一覧を貼り付ける", [["1", "停留所の一覧", "始発から順に、1行に1停留所ずつ貼り付けます。AIが作った一覧は、そのまま貼り付けられます。"], ["2", "下の一覧に入れる", "押すと、下に停留所が並びます。"]]],
    ["正しいか確かめる", [["3", "停留所の名前", "実際の停留所と見比べて、間違いを直します。「消す」で外し、「＋」で足せます。"], ["4", "路線番号", "必ず入れてください。路線名は、なくても構いません。"], ["5", "決定して英語表記へ", "押すと、よみを確かめる画面に進みます。"]]],
    ["よみを確かめる（次の画面）", [["", "停留所のよみ", "正しいか確かめます。よみを直すと、英語表記も変わります。"], ["", "よみは正しい・決定", "押すと、登録が終わります。"]]]]],
  [3, "行き先を選ぶ", 530, "路線を登録したあとの、最初の画面です。", [
    ["乗務を始める", [["1", "行き先のボタン", "押すと、乗務中の画面に進みます。"]]],
    ["路線を増やす・直す", [["2", "登録した路線の一覧・追加", "路線を足す、直す、消すときに押します。"]]]]],
  [4, "質問や案内を選ぶ", 1899, "乗務中の画面です。", [
    ["必要なときに変える", [["1", "路線を変える", "行き先を選ぶ画面に戻ります。"], ["2", "設定", "使える支払い方法を直せます。"], ["3", "お客様の言語", "わからないときは「両方」のままで使えます。"], ["4", "よく使う質問を登録する", "選んだ質問が、この場所に並びます。"]]],
    ["お客様に見せる", [["5", "聞く（緑のボタン）", "質問の画面が出ます。答えは、お客様に押してもらいます。"], ["6", "伝える（白いボタン）", "案内の画面を見せるだけです。運賃を計算するときは、計算機が出ます。"], ["7", "ほかの案内を開く", "「ここが終点です」など、残りの案内が出ます。"]]]]],
  [5, "お客様に見せる", 1089, "「何人分払いますか」を押したときの例です。", [
    ["乗務員が押す", [["1", "戻る", "乗務中の画面に戻ります。"], ["2", "言葉の切り替え", "英語だけ、中国語（簡体字）だけにできます。"]]],
    ["お客様が押す", [["3", "＋と−", "人数を選びます。"], ["4", "Done／确定（決定）", "押すと、答えが日本語で出ます。"]]]]],
  [6, "答えを読む", 1213, "お客様が答えたあとの画面です。", [
    ["やりとりを続ける", [["1", "次の操作", "続けて聞くとよい質問が出ます。"], ["2", "運賃を計算する", "計算機が出ます。金額を入れて「お客様に見せる」を押します。"]]],
    ["終える・見せ直す", [["3", "次のお客様へ（消去）", "人数などの答えを消します。お客様が替わったら押してください。"], ["4", "もう一度見せる", "同じ質問の画面を、もう一度出します。"]]]]],
];
const QA = [
  ["準備をせずに試せますか。", "「準備をせずに始める」を押すと、すぐに使えます。停留所を選んでもらう質問は、路線を登録すると使えるようになります。"],
  ["登録した停留所を直したい。", "「登録した路線の一覧・追加」を開き、直したい路線の「編集」を押します。"],
  ["スマホを替えるときは、どうしますか。", "「登録した路線の一覧・追加」で保存用URLを作り、新しいスマホで開くと、路線を移せます。"],
  ["登録した内容は、どこに保存されますか。", "お使いのスマホの中に保存します。会社や作者には送られません。"],
];
const AI = `<div class="ai" id="ai">
<h3 class="big">停留所を、1つずつ手で打つ必要はありません。</h3>
<p>ChatGPTやGeminiなど、ふだん使っているAIに一覧を作ってもらい、コピーして貼り付けます。よみがなと英語表記も、AIがまとめて書いてくれます。</p>
<ol>
<li><h4>頼み方の文を写す</h4><p>AIへの頼み方は用意してあります。ボタンを押すと写せます。</p>
<div class="pic" aria-hidden="true"><small>会話ボード</small><i class="btn">AIへの頼み方を写す</i></div></li>
<li><h4>AIに貼り付ける</h4><p>会社名と路線を書き足して送ると、一覧が返ってきます。</p>
<div class="pic" aria-hidden="true"><small>AIの画面（例）</small><i class="ask">次のバス路線の停留所を、始発から終点まで順番どおりに…</i><code>中央駅,ちゅうおうえき,Chuo Station;<br>市役所前,しやくしょまえ,City Hall;<br>桜町一丁目,さくらまちいっちょうめ,…</code></div></li>
<li><h4>一覧を貼り付ける</h4><p>返ってきた一覧をコピーして貼ると、停留所がまとめて入ります。</p>
<div class="pic" aria-hidden="true"><small>会話ボード</small><i class="btn">下の一覧に入れる</i><i class="row">中央駅</i><i class="row">市役所前</i><i class="row">桜町一丁目</i></div></li>
</ol>
<p class="check"><b>登録する前に、実際の停留所と見比べてください。</b>AIの一覧には、抜けや字の間違いがあります。公式の時刻表や路線図も一緒に渡すと、間違いが減ります。</p>
</div>`;
// 見出しの帯に散らすバスの部品。[部品, 高さ, 右端からの%, 上から, 奥に薄く]
const ART = {
  1: [["strap", 190, 40, 0, 1], ["fare", 164, 6, 28]],
  2: [["stop", 300, 36, 70, 1], ["stop", 250, 25, 110, 1], ["stop", 470, 7, 22]],
  3: [["tire", 420, 26, 40, 1], ["shift", 210, 7, 24]],
  4: [["bell", 454, 33, -6, 1], ["door", 168, 6, 26]],
  5: [["strap", 190, 30, 0, 1], ["bell", 350, 9, -6]],
  6: [["shift", 300, 34, 60, 1], ["tire", 380, 3, 28]],
  qa: [["door", 260, 36, 60, 1], ["strap", 200, 4, 0]],
};
const band = (k, t) => `<div class="band">${ART[k].map(a => part(...a)).join("")}<div class="in"><h2 class="sign">${t}</h2></div></div>`;
const step = ([n, t, h, cap, groups]) => `<section class="step" id="s${n}">${band(n, `${n}. ${t}`)}<div class="in">
${n === 2 ? AI : ""}<div class="shot"><figure><img src="guide-${n}.webp" width="720" height="${h}"${n > 1 ? ' loading="lazy"' : ""} alt="「${t}」の画面。番号は説明の番号と同じ"><figcaption>${cap}</figcaption></figure>
<div>${groups.map(([g, items]) => `<h3>${g}</h3><ol>${items.map(([k, a, b]) => `<li>${k && `<i>${k}</i>`}<p><b>${a}</b>${b}</p></li>`).join("")}</ol>`).join("\n")}${n === 2 ? part("stop", 400, 0, 0) : ""}</div></div></div></section>`;
const GDESC = "バス乗務員用英中会話ボードの使い方です。支払い方法の選び方、AIが作った停留所の一覧を貼り付けて登録する方法、お客様への見せ方を、実際の画面で説明します。";
write("guide.html", `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b4a9b">
<title>使い方｜${NAME}</title>
<meta name="description" content="${GDESC}">
<link rel="canonical" href="${SITE}guide.html">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}guide.html">
<meta property="og:title" content="使い方｜${NAME}">
<meta property="og:description" content="${GDESC}">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="phrases.css">
</head>
<body class="guide">
${SPRITE}
<header class="hero">${part("strap", 210, 7, -6)}<div class="in">
<a class="more" href="phrases.html">← ${NAME}</a>
<h1>使い方</h1>
<p>日本語のボタンを押すと、質問や案内を英語と中国語（簡体字）でお客様に見せられます。準備は最初の1回だけです。乗務のときは、3の「行き先を選ぶ」から始めます。</p>
<p>開くところ：<a href="./">bus-kaiwa.vercel.app</a><br>必ず停車中に操作してください。</p>
</div></header>
<div class="in">
<nav aria-label="目次">${[["はじめに準備する", 0, 2], ["お客様とやりとりする", 2, 6]].map(([t, a, b]) => `<div><b>${t}</b><ol>${STEPS.slice(a, b).map(([n, t]) => `<li><a href="#s${n}"><i>${n}</i><span>${t}</span></a></li>`).join("")}</ol></div>`).join("")}</nav>
</div>
<main>
${STEPS.map(step).join("\n")}
<section class="step">${band("qa", "よくある質問")}<div class="in">
<dl class="change qa">${QA.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("\n")}</dl></div></section>
</main>
<div class="in">
<div class="go last">${USE("")}<a class="plate" href="phrases.html"><span>紹介ページに戻る</span></a></div>
<p class="fine note">個人が作った試作版で、バス会社の公式アプリではありません。利用によって生じた損害について、作者は一切の責任を負いません。</p>
</div>
${BAR}
<script src="bar.js"></script>
</body>
</html>
`);
fs.writeFileSync(at("sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}</loc></url>
<url><loc>${SITE}phrases.html</loc></url>
<url><loc>${SITE}guide.html</loc></url>
</urlset>
`);
console.log(PICKS.length + "の表現で phrases.html と、guide.html を作りました");
