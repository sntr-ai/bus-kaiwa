// 紹介ページ（phrases.html）を data.js の文から作る。data.js を直したら `node make-phrases.cjs` を実行する
const fs = require("fs"), path = require("path");
const at = f => path.join(__dirname, f);
const { PHRASES, UI } = new Function(fs.readFileSync(at("data.js"), "utf8") + ";return { PHRASES, UI };")();
const SITE = "https://bus-kaiwa.vercel.app/", NAME = "バス乗務員用英中会話ボード";
const KOMA = [ // 4コマの言葉（空白で改行してよい所を示す）と、絵の説明。絵は make-koma.cjs で作る
  ["外国語で尋ねられても、 分からない", "お客様がクレジットカードを手に外国語で尋ね、運転士が困っている"],
  ["日本語で答えても、 伝わらない", "運転士が日本語でカードは使えないと答えるが、お客様に伝わらない"],
  ["後ろには列。 時間だけが過ぎていく", "後ろに降りたい乗客が並び、時計の針が進んでいく"],
  ["画面を見せれば、 伝わる", "運転士がスマホの画面を見せ、お客様が笑顔で応じる"]];
const TITLE = `バスの接客で使う英語・中国語フレーズ一覧｜${NAME}`;

// [id, 見出し, 載せる文, その場面で会話ボードを使うとできること]
const GROUPS = [
  ["money", "両替・おつり", ["change", "bill", "nochange"], "よく使う案内を選んでおくと、乗務中の画面のいちばん上に並びます。"],
  ["fare", "運賃の支払い", ["people", "payoff", "showpass", "pay"], "人数と運賃を入れると合計を計算し、その金額をお客様に見せられます。"],
  ["pay", "使える支払い方法", ["ic", "cardng", "phoneng"], "自分のバスで使える支払い方法を選ぶと、それに合う案内だけが出ます。"],
  ["stop", "乗った場所・行き先", ["board", "alight", "notgo", "last"], "自分の路線を登録すると、お客様が停留所の一覧から選んで答えられます。"],
  ["ticket", "整理券", ["taketicket", "ticket"], "お客様が整理券の番号を入れると、日本語の画面で番号を確かめられます。"],
  ["safe", "安全・体調", ["sit", "sick", "wait"], "具合を尋ねると、お客様の答えが日本語で出ます。"],
];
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
const used = GROUPS.flatMap(g => g[2]);
const miss = PHRASES.filter(p => !used.includes(p.id)).map(p => p.id);
if (miss.length || used.length !== PHRASES.length) throw new Error("一覧に入っていない文があります: " + miss);

const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CASH = { ja: "現金", en: "cash", zh: "现金" };
const say = (p, l) => esc(p[l].replace("{pay}", CASH[l]));
const nb = s => s.replace(/[\d,]+-yen/g, "<span>$&</span>"); // 金額の途中で改行させない
const all = id => { const p = PHRASES.find(x => x.id === id); return p.accepted ? [{ ...p.accepted, id: id + "-ok" }, p] : [p]; };
const one = p => `<article id="p-${p.id}">
<h3>${say(p, "ja")}</h3>
<div class="say"><p lang="en">${nb(say(p, "en"))}</p><p lang="zh-Hans">${say(p, "zh")}</p></div>
<button type="button" data-show="p-${p.id}" aria-label="「${say(p, "ja")}」を大きく見せる" hidden>見せる</button>${p.options ? `
<div class="answers"><h4>お客様が選べる答え</h4><ul>${p.options.map(o => `<li><b>${esc(o.ja)}</b><span lang="en">${esc(o.en)}</span><span lang="zh-Hans">${esc(o.zh)}</span></li>`).join("")}</ul></div>` : ""}
</article>`;
const count = used.flatMap(all).length;
const DESC = `両替、運賃、ICカード、整理券、行き先など、バスの接客でよく使う${count}の表現を、日本語・英語・中国語（簡体字）で一覧にしました。スマホの画面を見せるだけで使える、バス運転士・乗務員のための無料ツールの紹介ページです。`;
const DEMO = [["change", "両替を お願いします"], ["alight", "どこまで 行きますか"], ["taketicket", "整理券を お取りください"], ["sit", "座るか つかまってください"]];
const first = all(DEMO[0][0])[0];

fs.writeFileSync(at("phrases.html"), `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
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
<p><b>バスの接客で使う英語・中国語フレーズ一覧</b>よく使う${count}の表現が、画面を見せるだけで伝わります。支払い方法や停留所は、自分の会社と路線に合わせられます。</p>
<div class="go"><a class="cta" href="./">会話ボードを開く</a><a class="more" href="#fit">使い方の動画を見る</a></div>
<p class="fine">登録不要。必ず停車中に操作してください。</p>
</div>
<div class="demo">
<div class="picks" hidden><p>押すと、お客様に見せる画面が変わります</p>
${DEMO.map(([id, t], i) => `<button type="button" data-demo="p-${id}" aria-pressed="${!i}">${t.split(" ").map(w => `<span>${w}</span>`).join("")}</button>`).join("\n")}</div>
<div class="phone"><div class="screen" aria-live="polite">
<div class="msg"><p lang="en">${say(first, "en")}</p><p lang="zh-Hans">${say(first, "zh")}</p><p>${say(first, "ja")}</p></div>
</div></div>
</div>
</div></header>
<section class="koma"><div class="in">
<h2>こんなこと、ありませんか</h2>
<ol>${KOMA.map(([t, alt], i) => `<li><img src="koma-${i + 1}.svg" width="400" height="400" alt="${alt}"><p>${t.split(" ").map(w => `<span>${w}</span>`).join("")}</p></li>`).join("\n")}</ol>
</div></section>
<div class="in body">
<nav aria-label="場面から探す">${GROUPS.map(([k, t]) => `<a href="#${k}">${t}</a>`).join("")}</nav>
<main>
${GROUPS.map(([k, t, ids, tip]) => `<section id="${k}"><h2>${t}</h2>
${ids.flatMap(all).map(one).join("\n")}
<aside><p><b>会話ボードなら</b>${tip}</p><a href="./">会話ボードを開く</a></aside>
</section>`).join("\n")}
</main>
</div>
<section class="about" id="fit"><div class="in">
<video controls muted playsinline preload="none" poster="demo.jpg" width="720" height="1280" aria-label="会話ボードの操作を録画した動画。音声なし、日本語字幕つき"><source src="demo.mp4" type="video/mp4"></video>
<div class="fit">
<h2>自分の会社と路線に<br>合わせて使えます</h2>
<p>実際に操作した${Math.round(demo.sec)}秒の動画です。<span class="js" hidden>項目を押すと、その場面から見られます。</span></p>
<ol>${CHAPTERS.map(([t, d], i) => `<li data-t="${demo.at[i]}"><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol>
<a class="cta" href="./">会話ボードを開く</a>
<p class="fine">音声なし、約${demo.mb}MB。路線と停留所は架空の例です。英語表記を自動で作るときは、初回だけ約18MBのデータを受信します。</p>
</div>
</div></section>
<footer><div class="in">
<h2>ご利用の前に</h2>
<dl>
<div><dt>必ず停車中に操作してください</dt><dd>走行中は使わないでください。</dd></div>
<div><dt>会社の決まりに合わせて使ってください</dt><dd><span>支払い方法や両替は会社により異なります。</span><span>翻訳に誤りがあることもあります。</span></dd></div>
<div><dt>個人が作った試作版です</dt><dd><span>バス会社の公式アプリではありません。</span><span>利用によって生じた損害について、作者は一切の責任を負いません。</span></dd></div>
</dl>
</div></footer>
<dialog id="show" aria-label="お客様に見せる画面"><button type="button" id="close">閉じる</button><div class="msg"></div></dialog>
<script src="phrases.js"></script>
</body>
</html>
`);
fs.writeFileSync(at("sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}</loc></url>
<url><loc>${SITE}phrases.html</loc></url>
</urlset>
`);
console.log(count + "の表現で phrases.html を作りました");
