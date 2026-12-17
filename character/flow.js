/* flow.js — '과정 한눈에' 설명 애니메이션 (하루·시아·모아가 여섯 단계를 차례로 설명)
   그림: 초파리 연구실 표정 라이브러리 https://adminmrobo.github.io/fruitfly-lab-expressions/ 의 표정 그림을 줄여 character/img/ 에 둠.
   지금 화면의 주문서(window.CharPreview.order)로 그리므로, 주문서를 바꾸면 애니메이션도 바뀐다. */
(function () {
  "use strict";
  var K = window.CharKit, esc = window.LabKit.esc;
  var root = document.getElementById("howflow"); if (!root || !K || !window.CharPreview) return;
  var DUR = 7500;
  var WHO = { haru: "조수 하루", sia: "시아", moa: "모아" };
  var STEPS = [
    { key: "order", label: "주문서", who: "sia", img: "E07",
      say: "먼저 주문서예요. 한마디로 하면·성격·체형·의상·대표색 다섯 줄에, 실루엣 밖으로 튀는 곳 하나만 더 정하면 준비 끝!" },
    { key: "outline", label: "아웃라인", who: "haru", img: "E09", img2: "E19",
      say: "AI에게 보내기 전에 여기서 틀부터 봐요. 회색으로 형태를 보고, 검게 칠해서 튀는 곳이 보이는지 보고, 마지막에 3색을 얹어 봐요." },
    { key: "color", label: "색 70·25·5", who: "moa", img: "E07",
      say: "색은 세 가지 역할로 나눠요. 바탕 70, 보조 25, 강조 5. 기준에서 벗어난 만큼을 모두 더해서 10 이하면 정리돼 보여요." },
    { key: "check", label: "다섯 줄 점검", who: "sia", img: "E10", img2: "E16",
      say: "다섯 줄을 ○는 2점, △는 1점, ×는 0점으로 매겨요. 10점 만점이고, 낮은 막대가 고칠 곳이에요." },
    { key: "prompt", label: "2단계 프롬프트", who: "haru", img: "E07", img2: "E12",
      say: "프롬프트는 두 번에 나눠 보내요. 1단계 회색 아웃라인이 마음에 들 때까지만 다시 뽑고, 같은 대화에서 2단계로 색을 얹어요." },
    { key: "share", label: "퍼 가기", who: "moa", img: "E12", img2: "E19",
      say: "다 됐으면 퍼 가세요! Meta AI(Muse), 모두의 AI, 그 밖의 AI 대화창에 붙여 넣으면 돼요. 퍼 간 횟수도 여기 쌓여요." }
  ];
  var stepsEl = document.getElementById("infoSteps"), stage = document.getElementById("infoStage");
  var img = document.getElementById("infoImg"), nameEl = document.getElementById("infoName"), sayEl = document.getElementById("infoSay");
  var playBtn = document.getElementById("infoPlay");
  var cur = 0, playing = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches), timer = null, subTimers = [], started = false;
  root.style.setProperty("--dur", (DUR / 1000) + "s");
  stepsEl.innerHTML = STEPS.map(function (s, i) { return '<li data-i="' + i + '"><b>' + (i + 1) + "</b>" + esc(s.label) + '<span class="t"></span></li>'; }).join("");

  function later(fn, ms) { subTimers.push(setTimeout(fn, ms)); }
  function clearSubs() { subTimers.forEach(clearTimeout); subTimers = []; }
  function face(who, code) { img.src = "img/" + who + "_" + code + ".webp"; img.classList.remove("pop"); void img.offsetWidth; img.classList.add("pop"); }
  function order() { return K.norm(window.CharPreview.order); }

  /* ---------- 단계별 무대 ---------- */
  var BUILD = {
    order: function () {
      var o = order(), L = K.outline(o);
      var lines = [L[0], L[1], L[2], L[3], L[4]];
      stage.innerHTML = "<h4>① 주문서 다섯 줄 + 튀는 곳 하나</h4><ul class='i-lines'>" +
        lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "<li class='star'>★ " + esc(L[5]) + "</li></ul>";
      stage.querySelectorAll(".i-lines li").forEach(function (li, i) { later(function () { li.classList.add("in"); }, 250 + i * 750); });
    },
    outline: function (s) {
      var o = order();
      stage.innerHTML = "<h4>② 그리기 전에 아웃라인부터 (앞 · 뒤)</h4><div class='i-fig'><canvas></canvas><figure class='i-ex'><img src='img/ex_L0699.webp' alt='코스튬 실루엣 시트 — 검게 칠해도 붓·방패·망토·리본·스카프로 갈려요' loading='lazy'><figcaption>실제 예 · 코스튬 실루엣 시트 — 검게 칠해도 붓·방패·망토·리본·스카프로 갈려요</figcaption></figure></div>" +
        "<div class='i-phase'><span data-p='gray'>회색 — 형태만</span><span data-p='black'>검은 실루엣 — 튀는 곳 보이나?</span><span data-p='color'>3색</span></div>";
      var cv = stage.querySelector("canvas"), ph = stage.querySelectorAll(".i-phase span");
      function show(m, k) { window.CharPreview.renderTo(cv, o, m, true); ph.forEach(function (p) { p.classList.toggle("on", p.dataset.p === m); }); if (k) face(s.who, k); }
      show("gray"); later(function () { show("black"); }, 2300); later(function () { show("color", s.img2); }, 4700);
    },
    color: function () {
      var o = order(), a = K.accPct(o), dev = Math.abs(o.base.pct - 70) + Math.abs(o.sec.pct - 25) + Math.abs(a - 5);
      function bar(label, parts) {
        return "<div class='i-bar'><span>" + label + "</span><div class='track'>" + parts.map(function (p) {
          return "<i data-w='" + p[0] + "' style='background:" + esc(p[1]) + ";color:" + (K.lum(p[1]) < 0.45 ? "#fff" : "#1f2224") + "'>" + (p[0] >= 8 ? p[0] + "%" : "") + "</i>"; }).join("") + "</div></div>";
      }
      stage.innerHTML = "<h4>③ 색은 세 가지 역할 — 기준과 내 주문서 비교</h4>" +
        bar("기준", [[70, "#c9ccd3"], [25, "#8f949c"], [5, "#3a3d44"]]) +
        bar("내 주문서", [[o.base.pct, o.base.hex], [o.sec.pct, o.sec.hex], [a, o.acc.hex]]) +
        "<div class='i-colrow'><div>" + "<div class='i-gauge'><div>벗어난 정도 = |" + o.base.pct + "−70| + |" + o.sec.pct + "−25| + |" + a + "−5| = <b data-n>0</b> " +
        "<span class='note'>(10 이하면 정리되어 보임)</span></div><div class='g'><span class='needle'></span></div><div class='ticks'><span>0</span><span>10 ✓</span><span>20</span><span>30</span><span>40+</span></div></div></div><figure class='i-ex'><img src='img/ex_L0324.webp' alt='설정 시트 오른쪽 색 견본 — 색을 몇 개로 묶었는지 보여요' loading='lazy'><figcaption>실제 예 · 설정 시트 오른쪽 색 견본 — 색을 몇 개로 묶었는지 보여요</figcaption></figure></div>";
      later(function () { stage.querySelectorAll(".track i").forEach(function (i) { i.style.width = i.dataset.w + "%"; }); }, 200);
      later(function () {
        stage.querySelector(".needle").style.left = "calc(" + Math.min(100, dev / 40 * 100) + "% - 2px)";
        countUp(stage.querySelector("[data-n]"), dev, 1100);
      }, 1500);
    },
    check: function (s) {
      var ck = K.check(order()), COL = ["#f6d0d0", "#fff0c7", "#cfe9db"];
      stage.innerHTML = "<h4>④ 다섯 줄 점검 — 막대 높이가 점수</h4><div class='i-chart'>" +
        "<span class='lvl' style='bottom:50%'>1점 △</span><span class='lvl' style='bottom:100%'>2점 ○</span>" +
        ck.lines.map(function (l) { return "<div class='col'><em>" + K.SIGN[l.mark] + "</em><i data-h='" + (l.mark * 50) + "' style='background:" + COL[l.mark] + "'></i></div>"; }).join("") +
        "</div><div class='i-xl'>" + ck.lines.map(function (l) { return "<span>" + esc(l.name) + "</span>"; }).join("") + "</div>" +
        "<div class='i-total'>합계 <b data-n>0</b> / 10</div>";
      later(function () { stage.querySelector(".i-chart").classList.add("go"); stage.querySelectorAll(".i-chart .col i").forEach(function (i, k) { setTimeout(function () { i.style.height = "calc(" + i.dataset.h + "% - 2px)"; }, k * 180); }); }, 250);
      later(function () { countUp(stage.querySelector("[data-n]"), ck.score, 900); if (ck.score >= 8) face(s.who, s.img2); }, 1500);
    },
    prompt: function (s) {
      var o = order();
      stage.innerHTML = "<h4>⑤ 프롬프트는 두 번에 나눠서</h4><div class='i-flow'>" +
        "<svg viewBox='0 0 560 230' role='img' aria-label='주문서에서 1단계 회색 아웃라인, 마음에 들 때까지 다시 뽑기, 같은 대화에서 2단계 색, 완성으로 가는 흐름'>" +
        "<defs><marker id='ar' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' orient='auto'><path d='M0 0L10 5L0 10z' fill='#1f2224'/></marker></defs>" +
        box(10, 80, 92, 60, "주문서", "#fbfaf7") + box(150, 60, 120, 100, "", "#f3f4f6") + box(330, 60, 120, 100, "", "#fffbea") + box(490, 80, 62, 60, "완성", "#e8f2ec") +
        "<text x='210' y='180' text-anchor='middle' font-size='13' font-weight='700'>1단계 · 회색</text><text x='390' y='180' text-anchor='middle' font-size='13' font-weight='700'>2단계 · 색</text>" +
        "<path id='fp' d='M102 110 L150 110 M270 110 L330 110 M450 110 L490 110' stroke='#1f2224' stroke-width='2' fill='none' marker-end='url(#ar)'/>" +
        "<path d='M240 60 C 250 10, 170 10, 180 58' stroke='#d9577f' stroke-width='2' fill='none' stroke-dasharray='5 4' marker-end='url(#ar)'/>" +
        "<text x='210' y='22' text-anchor='middle' font-size='12' fill='#d9577f'>마음에 들 때까지 다시 뽑기</text>" +
        "<text x='300' y='214' text-anchor='middle' font-size='12' fill='#5b6474'>같은 대화에서 이어서 — 새 대화면 1단계 그림을 잊어요</text>" +
        "<foreignObject x='160' y='66' width='100' height='92'><canvas xmlns='http://www.w3.org/1999/xhtml' data-m='gray' style='width:100px;height:auto;image-rendering:pixelated'></canvas></foreignObject>" +
        "<foreignObject x='340' y='66' width='100' height='92'><canvas xmlns='http://www.w3.org/1999/xhtml' data-m='color' style='width:100px;height:auto;image-rendering:pixelated'></canvas></foreignObject>" +
        "<circle class='dot' r='7'><animateMotion dur='3.2s' repeatCount='indefinite' path='M102 110 L150 110 L270 110 L330 110 L450 110 L490 110'/></circle>" +
        "</svg><div class='i-done'><img src='img/ex_L0287.webp' alt='모아의 패션 시트' loading='lazy'><span><b>2단계까지 마치면</b> 이런 설정 시트가 됩니다. 가운데 전신과 양옆의 작은 컷 — 같은 사람이 여러 장에서 같게 나오는 게 목표예요.<br><small class='note'>실제 예 · 모아의 패션 시트</small></span></div></div>";
      stage.querySelectorAll("canvas[data-m]").forEach(function (c) { window.CharPreview.renderTo(c, o, c.dataset.m, true); });
      later(function () { face(s.who, s.img2); }, 4200);
      function box(x, y, w, h, t, fill) { return "<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + h + "' rx='12' fill='" + fill + "' stroke='#1f2224' stroke-width='2'/>" +
        (t ? "<text x='" + (x + w / 2) + "' y='" + (y + h / 2 + 5) + "' text-anchor='middle' font-size='14' font-weight='700'>" + t + "</text>" : ""); }
    },
    share: function (s) {
      var T = [["Meta AI · Muse", 90, 40], ["모두의 AI", 470, 40], ["ChatGPT·Gemini·Claude", 90, 200], ["공유 링크", 470, 200], ["AI에게 가이드 주소", 280, 222]];
      stage.innerHTML = "<h4>⑥ 퍼 가기 — 한 번 만든 프롬프트를 여러 AI로</h4><div class='i-hub'><svg viewBox='0 0 560 245' role='img' aria-label='가운데 프롬프트에서 Meta AI, 모두의 AI, 그 밖의 AI, 공유 링크, 가이드 주소로 퍼져 나가는 그림'>" +
        T.map(function (t, i) { var d = "M280 118 L" + t[1] + " " + t[2];
          return "<path d='" + d + "' stroke='#c9ccd3' stroke-width='2' fill='none'/><circle class='dot' r='5'><animateMotion dur='2.4s' begin='" + (i * 0.35) + "s' repeatCount='indefinite' path='" + d + "'/></circle>" +
            "<rect x='" + (t[1] - 82) + "' y='" + (t[2] - 16) + "' width='164' height='32' rx='16' fill='#fff' stroke='#1f2224' stroke-width='1.5'/><text x='" + t[1] + "' y='" + (t[2] + 5) + "' text-anchor='middle' font-size='13' font-weight='700'>" + t[0] + "</text>"; }).join("") +
        "<rect x='215' y='92' width='130' height='52' rx='14' fill='#1f2224'/><text x='280' y='115' text-anchor='middle' font-size='14' font-weight='700' fill='#fff'>내 프롬프트</text><text x='280' y='134' text-anchor='middle' font-size='12' fill='#f2b632' data-n>퍼 간 횟수 …</text>" +
        "</svg></div>";
      if (window.LabKit.readShare) window.LabKit.readShare("character", ["copy", "share", "link", "guide", "open"]).then(function (r) {
        var n = stage.querySelector("[data-n]"); if (n) n.textContent = (r.global ? "모두 " : "이 브라우저 ") + r.total.toLocaleString() + "번 퍼 감"; });
      later(function () { face(s.who, s.img2); }, 3800);
    }
  };
  function countUp(el, to, ms) { if (!el) return; var t0 = performance.now(); (function f(t) { var k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(f); })(t0); }

  function go(i) {
    cur = (i + STEPS.length) % STEPS.length; clearSubs(); clearTimeout(timer);
    var s = STEPS[cur];
    stepsEl.querySelectorAll("li").forEach(function (li, k) { li.classList.toggle("on", k === cur); li.classList.toggle("done", k < cur);
      var t = li.querySelector(".t"); t.style.animation = "none"; void t.offsetWidth; t.style.animation = ""; });
    face(s.who, s.img); nameEl.textContent = WHO[s.who]; sayEl.textContent = s.say;
    BUILD[s.key](s);
    if (playing) timer = setTimeout(function () { go(cur + 1); }, DUR);
  }
  function setPlay(p) { playing = p; root.classList.toggle("paused", !p); playBtn.textContent = p ? "⏸ 멈춤" : "▶ 자동 재생"; clearTimeout(timer); if (p) timer = setTimeout(function () { go(cur + 1); }, DUR); }
  stepsEl.addEventListener("click", function (e) { var li = e.target.closest("li[data-i]"); if (li) go(+li.dataset.i); });
  document.getElementById("infoPrev").addEventListener("click", function () { go(cur - 1); });
  document.getElementById("infoNext").addEventListener("click", function () { go(cur + 1); });
  playBtn.addEventListener("click", function () { setPlay(!playing); });
  /* 보일 때 시작 */
  function start() { if (started) return; started = true; root.classList.toggle("paused", !playing); playBtn.textContent = playing ? "⏸ 멈춤" : "▶ 자동 재생"; go(0); }
  if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { start(); io.disconnect(); } }); }, { threshold: 0.25 }); io.observe(root); }
  else start();
  window.CharFlow = { go: go, setPlay: setPlay };
})();
