// 画面の下端のバー。最初の画面を過ぎたら「会話ボードを使う」と「先頭へ」を出す
{
  const bar = document.querySelector(".bar");
  new IntersectionObserver(([e]) => bar.classList.toggle("on", !e.isIntersecting && e.boundingClientRect.top < 0))
    .observe(document.querySelector(".hero .go, .hero h1"));
  bar.querySelector(".top").onclick = () => {
    scrollTo({ top: 0 }); // なめらかに動かすかは CSS の scroll-behavior に任せる
    const h = document.querySelector("h1"); h.tabIndex = -1; h.focus({ preventScroll: true });
  };
}
