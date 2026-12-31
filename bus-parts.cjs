// 使い方のページに散らすバスの部品の線画。設計図のように、線の太さは1種類、形は直線と正円だけにする
// 色は CSS で決める：線は color、面は --face
const t = (x, y, s, w, o = "") => `<text x="${x}" y="${y}" font-size="${s}" ${o}>${w}</text>`;
const c = (x, y, r, o = "") => `<circle cx="${x}" cy="${y}" r="${r}" ${o}/>`;
const r = (x, y, w, h, q = 0, o = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" ${o}/>`;
const p = (d, o = "") => `<path d="${d}" ${o}/>`;
const range = n => [...Array(n).keys()];
const NO = 'fill="none"';
const around = (n, rad, off, f) => range(n).map(i => { const a = (i + off) * 2 * Math.PI / n; return f(+(150 + rad * Math.sin(a)).toFixed(1), +(150 - rad * Math.cos(a)).toFixed(1)); }).join("");

const strap = x => p(`M${x - 9} 18V112M${x + 9} 18V112`, NO) + r(x - 14, 12, 28, 26, 4) + r(x - 13, 104, 26, 26, 4)
  + p(`M${x} 126L${x + 44} 196Q${x + 50} 212 ${x + 34} 212H${x - 34}Q${x - 50} 212 ${x - 44} 196Z`) + p(`M${x} 146L${x + 29} 194Q${x + 31} 199 ${x + 26} 199H${x - 26}Q${x - 31} 199 ${x - 29} 194Z`, 'class="hole"');
const plate = (x, name, open) => r(x, 4, 96, 232, 10) + c(x + 16, 20, 6) + c(x + 80, 220, 6)
  + t(x + 48, 46, 26, "閉") + r(x + 28, 62, 40, 92, 20, 'class="hole"') + (open ? r(x + 38, 98, 20, 72, 10) + c(x + 48, 160, 5, NO) : r(x + 38, 46, 20, 72, 10) + c(x + 48, 56, 5, NO))
  + t(x + 48, 198, 26, "開") + t(x + 40, 226, 17, name);

const PARTS = {
  // バス停（丸い板の「ひまわり型」）
  stop: [200, 480, r(94, 160, 12, 284) + c(100, 84, 80) + c(100, 84, 68, NO) + p("M34 66H166M34 104H166", NO) + t(100, 93, 23, "バスのりば") + r(48, 188, 104, 150, 4)
    + p("M48 214H152M74 214V338" + range(5).map(i => `M48 ${234.7 + i * 20.7}H152`).join(""), NO) + p("M62 444H138L152 474H48Z")],
  // フィンガーシフト（四角い握りとじゃばら。並びは R246 / 135）
  shift: [300, 300, range(5).map(i => r(20 + i * 15, 254 - i * 21, 260 - i * 30, 26, 13)).reverse().join("") + p("M122 176L116 122H184L178 176Z") + p("M112 8H188Q204 8 203 24L197 112Q196 128 180 128H120Q104 128 103 112L97 24Q96 8 112 8Z")
    + p("M121 46V84M140 46V84M159 46V84M178 46V65M121 65H178", NO) + t(121, 39, 16, "R") + t(140, 39, 16, "2") + t(159, 39, 16, "4") + t(178, 39, 16, "6") + t(121, 101, 16, "1") + t(140, 101, 16, "3") + t(159, 101, 16, "5")],
  // ドアの開閉スイッチ
  door: [312, 240, plate(4, "前扉", true) + plate(108, "中扉", false) + plate(212, "後扉", false)],
  // 停車の表示と押しボタン
  bell: [180, 440, r(78, -10, 24, 460) + r(28, 40, 124, 226, 40) + r(42, 78, 96, 42, 6) + t(90, 106, 18, "とまります") + c(90, 190, 44) + c(90, 190, 33, NO)],
  // タイヤ（大型車のホイールは10本ナット）
  tire: [300, 300, c(150, 150, 146) + c(150, 150, 130, NO) + around(40, 138, 0, (x, y) => c(x, y, 1.2, NO)) + c(150, 150, 98) + c(150, 150, 90, NO) + around(10, 74, .5, (x, y) => c(x, y, 9, 'class="hole"')) + around(10, 50, 0, (x, y) => c(x, y, 6)) + c(150, 150, 34) + c(150, 150, 22, NO)],
  // 運賃表示器。整理券の番号の下に運賃が並ぶ
  fare: [620, 236, r(4, 4, 612, 228, 10) + r(16, 16, 588, 204, 4, NO) + p("M72 16V220M72 84H604M72 152H604" + range(9).map(i => `M${125.2 + i * 53.2} 16V220`).join(""), NO) + t(44, 96, 26, "運") + t(44, 156, 26, "賃")
    + range(30).map(i => { const x = +(98.6 + (i % 10) * 53.2).toFixed(1), y = 16 + 68 * Math.floor(i / 10); return t(x, y + 27, 20, i + 1) + t(x, y + 56, 20, 510 - 10 * Math.floor(i * 1.3), 'class="led"'); }).join("")],
  // つり革
  strap: [420, 220, r(-10, 14, 440, 12, 6) + [70, 210, 350].map(strap).join("")],
};
exports.SPRITE = `<svg class="sprite" aria-hidden="true">${Object.entries(PARTS).map(([k, [w, h, s]]) => `<symbol id="p-${k}" viewBox="0 0 ${w} ${h}">${s}</symbol>`).join("\n")}</svg>`;
// 部品を1つ置く。h=高さ、x=右端からの距離（%）、y=上からの距離、faint=奥に薄く
exports.part = (k, h, x, y, faint) => `<svg class="part${faint ? " faint" : ""}" viewBox="0 0 ${PARTS[k][0]} ${PARTS[k][1]}" style="--h:${h};--w:${(PARTS[k][0] / PARTS[k][1]).toFixed(3)};--x:${x}%;--y:${y}" aria-hidden="true"><use href="#p-${k}"/></svg>`;
