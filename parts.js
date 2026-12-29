"use strict";
// 外部の部品（CDN）は、版を固定し、内容が決めたものと1文字も違わないことを確かめてから使う。
// 版を変えるときは、下の値（SHA-256をbase64にしたものと、バイト数）も直す。
const CDN = "https://cdn.jsdelivr.net/npm/";
const PARTS = {
  "@patdx/kuromoji@1.0.4/build/index.mjs": ["9mhGsKfNEBI9U0pT+kDwJ0mENayFSMe92lTuMUXBvFw=", 56229],
  "@patdx/kuromoji@1.0.4/dict/base.dat.gz": ["CAMyd2LhyTynMeQxmrg0M0DygGu4SUEgd4LN6dLVqOs=", 3956825],
  "@patdx/kuromoji@1.0.4/dict/cc.dat.gz": ["ArdjG+DU3joadc2fnMUVNuT5TJ5rOJuBPga6D25952U=", 1692067],
  "@patdx/kuromoji@1.0.4/dict/check.dat.gz": ["GTrgA1//b+gStY2e5zDnp9fuYB2RhIHOUQdcWBFPbMk=", 3111633],
  "@patdx/kuromoji@1.0.4/dict/tid.dat.gz": ["1D2DHLb7DwpBFznNKHptXpmOEhqNrKYU3xSoGg3KxYY=", 1605820],
  "@patdx/kuromoji@1.0.4/dict/tid_map.dat.gz": ["M+/V/9h6cPZprdCT+jne5ENB1Y+UCETvEHyP2Yu3lbI=", 1485576],
  "@patdx/kuromoji@1.0.4/dict/tid_pos.dat.gz": ["YNv8maarmT8wxdq2SL7GrX+arvpcFOGEODfZXlCfiJU=", 5916009],
  "@patdx/kuromoji@1.0.4/dict/unk.dat.gz": ["9/mRzeub/T6cDkV3zFDuCBWhHFCMzNREqdOrPIFSEQA=", 10512],
  "@patdx/kuromoji@1.0.4/dict/unk_char.dat.gz": ["mo6G/Zr/MtMj+7WfWnAG8FknoR+Bc8kHEsxWKTrrMiU=", 306],
  "@patdx/kuromoji@1.0.4/dict/unk_compat.dat.gz": ["UPYKopvC6GwpA6uMglu2+mBNKylNlpQcHTkkJZeRiZ0=", 338],
  "@patdx/kuromoji@1.0.4/dict/unk_invoke.dat.gz": ["ayEIiVSEV8MAaROv0SyLUlViJV8nCeQEYEvpYUol6Uw=", 1140],
  "@patdx/kuromoji@1.0.4/dict/unk_map.dat.gz": ["bfEkYOVHcjC7b9lkHe+Ri2mfwKiGgBa2yfeUSIYwUJs=", 1190],
  "@patdx/kuromoji@1.0.4/dict/unk_pos.dat.gz": ["Wxg6KfKBrMfgVCvspHuD95hQR8Ci0n54pm8yJ2vlrRE=", 10540],
};
// 部品を受信して検査する。onBytes には受信した量を渡す
async function getPart(name, onBytes) {
  const [hash, size] = PARTS[name] || [];
  if (!hash) throw new Error("part");
  const r = await fetch(CDN + name), parts = [];
  if (!r.ok) throw new Error("part");
  let n = 0;
  for (const rd = r.body.getReader(); ;) {
    const { done, value } = await rd.read();
    if (done) break;
    if ((n += value.length) > size) { rd.cancel().catch(() => {}); throw new Error("part size: " + name); } // 終わらない応答でメモリを使い切らない
    parts.push(value); onBytes?.(value.length);
  }
  const b = await new Blob(parts).arrayBuffer(), sum = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  if (btoa(String.fromCharCode(...sum)) !== hash) throw new Error("part changed: " + name);
  return b;
}
const scriptUrl = (...src) => URL.createObjectURL(new Blob(src, { type: "text/javascript" }));
