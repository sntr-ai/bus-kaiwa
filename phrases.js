// 紹介ページ（phrases.html）の動き
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const show = $("#show");
  // 一覧の文を、お客様に見せる形（英語・中国語・日本語の順）に写す
  const fill = (box, id) => {
    const a = document.getElementById(id), ja = document.createElement("p");
    ja.textContent = a.querySelector("h3").textContent;
    box.replaceChildren(...[...a.querySelectorAll(".say p")].map(p => p.cloneNode(true)), ja);
  };
  for (const e of $$("[hidden]")) e.hidden = false; // JavaScriptが動くときだけ、ボタンを出す

  for (const b of $$("[data-demo]")) b.onclick = () => {
    for (const x of $$("[data-demo]")) x.setAttribute("aria-pressed", x === b);
    fill($(".screen .msg"), b.dataset.demo);
    $(".screen .msg").animate?.([{ opacity: 0 }, { opacity: 1 }], matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200);
  };

  // 大きく見せる画面。スマホの「戻る」でも閉じる
  for (const b of $$("[data-show]")) b.onclick = () => {
    fill(show.querySelector(".msg"), b.dataset.show);
    show.showModal();
    history.pushState({ show: 1 }, "");
  };
  $("#close").onclick = () => show.close();
  show.onclose = () => { if (history.state?.show) history.back(); };
  addEventListener("popstate", () => { if (show.open) show.close(); });

  // 動画の章。押すとその場面から再生し、再生中の章に印を付ける
  const video = $("video"), chapters = $$("[data-t]").map(li => {
    const b = document.createElement("button"), h = li.querySelector("h3");
    b.type = "button"; b.append(...h.childNodes); h.append(b);
    return { b, t: +li.dataset.t };
  });
  for (const { b, t } of chapters) b.onclick = () => {
    const go = () => { video.currentTime = t; video.play(); };
    if (video.readyState) go(); else { video.addEventListener("loadedmetadata", go, { once: true }); video.load(); }
    const r = video.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) video.scrollIntoView({ block: "center" });
  };
  video.ontimeupdate = () => {
    const now = chapters.findLast(c => c.t <= video.currentTime + .05);
    for (const c of chapters) c === now ? c.b.setAttribute("aria-current", "true") : c.b.removeAttribute("aria-current");
  };

  // 今見ている場面に印を付ける
  const nav = $("nav"), links = new Map($$("nav a").map(a => [a.hash.slice(1), a]));
  const seen = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) {
      for (const a of links.values()) a.removeAttribute("aria-current");
      const a = links.get(e.target.id);
      a.setAttribute("aria-current", "true");
      nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.offsetWidth / 2 });
    }
  }, { rootMargin: "-25% 0px -70%" });
  for (const s of $$("main section")) seen.observe(s);
}
