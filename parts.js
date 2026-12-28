"use strict";
// 外部の部品（CDN）は、版を固定し、内容が決めたものと1文字も違わないことを確かめてから使う。
// 版を変えるときは、下の値（SHA-256をbase64にしたもの）も直す。
const CDN = "https://cdn.jsdelivr.net/npm/";
const PARTS = {
  "tesseract.js@5.1.1/dist/worker.min.js": "rKEiljn8mQfYb5boJZVaK3xXFtF/O8Os1x+cerZhgfw=",
  "tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js": "ziDtqVM8vtHmwrQnb7rh4K3GG2dUtVEwhL5gF4e0V88=",
  "tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js": "jwSqDMgee94z+A6S+gGnpmXwtIhNCYrPXenHEEoR36o=",
  "@tesseract.js-data/jpn@1.0.0/4.0.0_best_int/jpn.traineddata.gz": "K2Pr+/FITeSgjOU7Ke+YocF2WKk8vTistmXX0xbQvog=",
  "@patdx/kuromoji@1.0.4/build/index.mjs": "9mhGsKfNEBI9U0pT+kDwJ0mENayFSMe92lTuMUXBvFw=",
  "@patdx/kuromoji@1.0.4/dict/base.dat.gz": "CAMyd2LhyTynMeQxmrg0M0DygGu4SUEgd4LN6dLVqOs=",
  "@patdx/kuromoji@1.0.4/dict/cc.dat.gz": "ArdjG+DU3joadc2fnMUVNuT5TJ5rOJuBPga6D25952U=",
  "@patdx/kuromoji@1.0.4/dict/check.dat.gz": "GTrgA1//b+gStY2e5zDnp9fuYB2RhIHOUQdcWBFPbMk=",
  "@patdx/kuromoji@1.0.4/dict/tid.dat.gz": "1D2DHLb7DwpBFznNKHptXpmOEhqNrKYU3xSoGg3KxYY=",
  "@patdx/kuromoji@1.0.4/dict/tid_map.dat.gz": "M+/V/9h6cPZprdCT+jne5ENB1Y+UCETvEHyP2Yu3lbI=",
  "@patdx/kuromoji@1.0.4/dict/tid_pos.dat.gz": "YNv8maarmT8wxdq2SL7GrX+arvpcFOGEODfZXlCfiJU=",
  "@patdx/kuromoji@1.0.4/dict/unk.dat.gz": "9/mRzeub/T6cDkV3zFDuCBWhHFCMzNREqdOrPIFSEQA=",
  "@patdx/kuromoji@1.0.4/dict/unk_char.dat.gz": "mo6G/Zr/MtMj+7WfWnAG8FknoR+Bc8kHEsxWKTrrMiU=",
  "@patdx/kuromoji@1.0.4/dict/unk_compat.dat.gz": "UPYKopvC6GwpA6uMglu2+mBNKylNlpQcHTkkJZeRiZ0=",
  "@patdx/kuromoji@1.0.4/dict/unk_invoke.dat.gz": "ayEIiVSEV8MAaROv0SyLUlViJV8nCeQEYEvpYUol6Uw=",
  "@patdx/kuromoji@1.0.4/dict/unk_map.dat.gz": "bfEkYOVHcjC7b9lkHe+Ri2mfwKiGgBa2yfeUSIYwUJs=",
  "@patdx/kuromoji@1.0.4/dict/unk_pos.dat.gz": "Wxg6KfKBrMfgVCvspHuD95hQR8Ci0n54pm8yJ2vlrRE=",
};
// 部品を受信して検査する。onBytes には受信した量を渡す
async function getPart(name, onBytes) {
  const r = await fetch(CDN + name), parts = [];
  if (!r.ok || !PARTS[name]) throw new Error("part");
  for (const rd = r.body.getReader(); ;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); onBytes?.(value.length);
  }
  const b = await new Blob(parts).arrayBuffer(), sum = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  if (btoa(String.fromCharCode(...sum)) !== PARTS[name]) throw new Error("part changed: " + name);
  return b;
}
const scriptUrl = (...src) => URL.createObjectURL(new Blob(src, { type: "text/javascript" }));
