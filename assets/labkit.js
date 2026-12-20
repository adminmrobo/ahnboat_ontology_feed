/* ahnboat lab 도구함 공통 코드 — 모든 도구 페이지가 함께 쓴다.
   LabKit.TOOLS        도구 목록 (새 도구는 여기 한 줄 추가 → 모든 페이지 위쪽 메뉴에 나타남)
   LabKit.nav(el, cur, base)       위쪽 메뉴 그리기 (오른쪽 끝에 지금 도구의 버전)
   LabKit.versionBox(footer, id)   바닥글에 버전·바뀐 점 접기 상자
   LabKit.stamp(id)                지시문 끝에 붙이는 '어떤 판으로 만들었는지' 한 줄
   LabKit.sprites(base)            .spr 요소를 캐릭터 팩 동작 그림으로 움직이기
   LabKit.loadSX(base)             개념 지도 색인(feeds/search.json) 읽기 (Promise)
   LabKit.findConcepts(SX, text, sel)  글에서 관련 개념 찾기 (+ 관계로 이어진 개념)
   LabKit.checkLinks(SX, text)     AI 답의 연구실 링크를 개념 지도와 대조
   LabKit.esc(t)                   HTML 이스케이프
   LabKit.AIS                      지시문을 붙일 수 있는 생성 AI 이름 목록 (안내 문구에 함께 씀)
   LabKit.attachUI(el, opt)        첨부 고르기 상자 (첨부 없음 / 파일 첨부 / 본문 붙여넣기 + 범위 규칙 + 보안 안내)
   LabKit.promptHead(id, items)    지시문 맨 앞 'AI에게' 머리말 + [첨부 확인] 규칙
   LabKit.attachBody(st)           '본문 붙여넣기'일 때 지시문 끝에 붙는 [첨부 본문]
   LabKit.howto(el, opt)           사람용 사용법 카드 (지시문 바깥, 지시문에는 들어가지 않음)
*/
(function () {
  "use strict";
  /* 버전 표시: 도구를 고칠 때마다 log 맨 앞에 [버전, 날짜, 바뀐 점] 한 줄을 더한다. 맨 앞 줄이 지금 버전이다. */
  var TOOLS = [
    { id: "home",   href: "",        name: "연구실 도구함",   short: "도구함",
      log: [["v1.6", "2026-12-17", "다섯 번째 도구 '캐릭터 프롬프트 만들기'(character/) 추가, 모든 도구가 쓸 수 있는 퍼 가기 막대(LabKit.shareBar: 복사·휴대폰 공유·링크·AI에게 주소로 건네기와 퍼 간 횟수)"],
            ["v1.5", "2026-12-13", "네 번째 도구 '층별 온톨로지 보기'(layers/) 추가, 온톨로지에 층·관점·통로 구조(ontology/_layers.jsonld) 덧붙임"],
            ["v1.4", "2026-11-27", "모든 도구 공통: 첨부 고르기(초록·개요, A4 2장 이내면 본문 전체), 지시문 머리말·첨부 확인 규칙, 사람용 사용법 카드, 생성 AI 이름 목록(ChatGPT·Claude·Gemini 등)"],
            ["v1.3", "2026-11-26", "세 번째 도구 '강의 PPT 지시서 만들기'(deck/) 추가"],
            ["v1.2", "2026-11-26", "비포·애프터 그림 반영: 오리지널 'AI 손님 일곱'이 가이드 매뉴얼(도구함)을 받고 달라지는 두 컷"],
            ["v1.1", "2026-11-26", "'도구함이 하는 일' 비포·애프터 그림 자리 (그림을 올리면 자동으로 나타남)"],
            ["v1.0", "2026-11-26", "첫 판: 도구 목록, 공통 메뉴, 모든 도구가 함께 쓰는 코드(labkit)"]] },
    { id: "check",  href: "check/",  name: "아이디어 검증하기", short: "아이디어 검증", icon: "asst_spark",
      desc: "머릿속 아이디어를 연구실 개념 지도에 비춰, AI가 근거 있는 것과 없는 것을 나눠 답하게 합니다.",
      log: [["v1.5", "2026-11-27", "참고 자료 첨부(선택)·본문 붙여넣기, 지시문 머리말과 [첨부 확인] 규칙, 사람용 사용법 카드(ChatGPT·Claude·Gemini 등)"],
            ["v1.4", "2026-11-26", "연구실 도구함으로 옮김(check/), 공통 메뉴·버전 표시, 개념 찾기에서 숫자 낱말·예시 값 걸러 내기"],
            ["v1.3", "2026-11-24", "관계로 이어진 개념까지 찾기, 분야 카드에 색인 콘텐츠 수와 홈페이지 수를 함께 표시"],
            ["v1.2", "2026-11-24", "ChatGPT 시험 반영: 텍스트판 피드, 관련 개념 미리 찾기, 답 형식 선택, 답 확인 도우미"],
            ["v1.1", "2026-11-24", "Genspark 표지·무대 배경 그림, 공유 미리보기"],
            ["v1.0", "2026-11-24", "첫 판: 분야별 온톨로지 피드, 지시문 만들기, 하루·시아·모아 튜토리얼, AI 판단 코너"]] },
    { id: "review", href: "review/", name: "결과물 평가하기", short: "결과물 평가", icon: "sia_explain",
      desc: "아이디어·논문·제안서·사내 개선안·강의안·도안을 기준표로 채점하고, AI 점수가 부풀려졌는지 확인합니다.",
      log: [["v1.1", "2026-11-27", "첨부 고르기: 종류별 범위(논문 초록·제안서 요약 등, A4 2장 이내면 본문 전체)·파일 이름·본문 붙여넣기, 지시문 머리말과 [첨부 확인] 규칙, 사람용 사용법 카드"],
            ["v1.0", "2026-11-26", "첫 판: 기준표 6종(항목 40개), 심사위원·반대 심사위원, 튜토리얼, 점수 확인 도우미"]] },
    { id: "layers", href: "layers/", name: "분야 원형 온톨로지 보기", short: "분야 원형 온톨로지", icon: "robo_wow",
      desc: "연구실 온톨로지의 학술표준분류 중분류를 원 둘레에 놓고, 분야 사이 통로(공유 개념·후보)와 개념을 설명한 관점(수식·기전·측정 등)을 함께 살핍니다.",
      log: [["v1.2", "2026-12-20", "층으로 쌓은 보기를 원형 보기로 모두 바꿈: 분야끼리는 위아래가 없어 쌓으면 멀리 놓인 분야(철학·뇌과학 등)를 잇는 선이 중간 분야를 모두 지나가 보였음. 분야를 원 둘레에 같은 등급으로 놓고, 공유 개념이 많은 분야끼리 이웃하게 순서를 데이터에서 계산. 한 분야 개념은 분야 원 안, 공유 개념은 그 분야들 사이(여러 분야일수록 가운데), 통로는 분야 쌍마다 굵기로 묶은 띠. 화면 용어 층 → 분야"],
            ["v1.1", "2026-12-13", "층을 홈페이지 랙 대신 학술표준분류(교육부·한국연구재단) 중분류 9개로 다시 잡음, 개념은 도메인 꼬리표로 배치(없으면 추정). 랙 기준에서 생긴 '층 사이 관계 0'을 바로잡고 직접 잇는 관계·층 구성이 다른 관계·이어진 층 쌍을 보여 줌"],
            ["v1.0", "2026-12-13", "첫 판: 분야를 층으로 쌓은 보기, 층 펼치기(해설 시리즈 덩어리·관계선), 관점 8종 필터, 통로(공유 개념 확정·같은 이름·정의 유사 후보), 층 사이 통로 표, 개념 찾기"]] },
    { id: "deck",   href: "deck/",   name: "강의 PPT 지시서 만들기", short: "강의 지시서", icon: "moa_report",
      desc: "강의 아이디어를 쓰면(급하면 3~4줄만) Genspark 같은 AI 슬라이드 도구에 맡길 강의 제작 지시서(md 파일)를 만들어 줍니다. 예시 지시서 2개 포함.",
      log: [["v1.3", "2026-11-27", "빈자리 채우기 지시문에 머리말·[첨부 확인] 규칙, 참고 자료 첨부(강의계획서 개요 등), 사람용 사용법 카드"],
            ["v1.2", "2026-11-26", "3~4줄 자동 생성: 맨 위 상자에 형식 없이 3~4줄만 쓰면 쓰는 동안 완성된 md 지시서가 바로 만들어지고 내려받기 — 빈자리([AI가 채움])는 연구실 기본값으로 채움"],
            ["v1.1", "2026-11-26", "빠른 만들기: 3~4줄(주제·대상과 장 수·실습과 질문·도구와 언어)만 쓰면 질문에 맞는 차트 추천, 주/보조 도구 역할 판별, 목표 장 수 맞추기까지 자동으로 지시서 생성"],
            ["v1.0", "2026-11-26", "첫 판: 아이디어 → 강의 틀(차트 이어 묻기형·대시보드형) → 언어판 → 지시서 md 내려받기, AI 빈자리 채우기 지시문, 지시서 점검 도우미, 예시 2개"]] },
    { id: "character", href: "character/", name: "캐릭터 프롬프트 만들기", short: "캐릭터 프롬프트", icon: "moa_sparkle",
      desc: "주문서 다섯 줄을 쓰면 그림을 만들기 전에 픽셀 아웃라인(앞·뒤 2면도)을 먼저 보여 주고, 생성 AI에게 건넬 2단계 프롬프트(회색 아웃라인 → 색)를 만들어 줍니다. Meta AI·모두의 AI 등으로 바로 퍼 가고, 퍼 간 횟수가 보입니다.",
      log: [["v1.4", "2026-12-18", "표지를 GPT 이미지로 새로 그림(16비트 픽셀, 식구 설정 시트 참고) — 표지 A(겹쳐 선 세 식구)를 맨 위·공유 미리 보기에, 대체 표지 B(설계 작업실)·정사각 썸네일을 img/에 둠, 요청문은 img/cover_gpt_jobs.jsonl"],
            ["v1.3", "2026-12-18", "표지를 연구실 식구 버전으로 — 시아·모아·하루의 전신 픽셀 그림(초파리 연구실 표정 라이브러리 motions)이 회색 → 검은 실루엣 → 색 순서로 겹쳐 선 모습"],
            ["v1.2", "2026-12-18", "표지 그림(cover.png·webp, 공유 미리 보기 그림) 추가, '과정 한눈에' 설명 애니메이션 — 하루·시아·모아가 여섯 단계(주문서·아웃라인·색 70·25·5 막대와 게이지·다섯 줄 점검 막대 차트·2단계 흐름도·퍼 가기 허브)를 지금 쓴 주문서로 설명, 표정 그림은 초파리 연구실 표정 라이브러리, 실제 예 그림은 로컬 LLM용 그림 라이브러리(L0699·L0324·L0287)"],
            ["v1.1", "2026-12-18", "아웃라인을 귀엽게: 머리를 키운 '귀엽게' 비율(미리 보기만, 프롬프트는 주문서 비율 그대로)과 '주문서 그대로' 전환, 큰 눈과 반짝임·볼·표정별 입, 앞머리·옆머리, 둥근 어깨·손·신발, 해상도 96×164로 올림"],
            ["v1.0", "2026-12-17", "첫 판: 주문서(캐릭터 디자인편 1~5부) → 픽셀 아웃라인 미리 보기(회색·검은 실루엣·3색, 앞·뒤) → 다섯 줄 점검 10점 → 이미지 AI용 2단계 프롬프트(영어·한국어) → 글 AI용 설정표 요청문 → 퍼 가기(복사·휴대폰 공유·공유 링크·AI에게 가이드 주소로 건네기, 퍼 간 횟수), 예시 3벌, AI용 가이드 guide.txt"]] }
  ];
  TOOLS.forEach(function (t) { t.version = t.log[0][0]; t.date = t.log[0][1]; });
  function tool(id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; }
  function ver(id) { var t = tool(id); return t ? t.version : ""; }
  /* 지시문 끝에 붙이는 한 줄: 어떤 판으로 만든 지시문인지 남긴다 */
  function stamp(id) { var t = tool(id); return t ? "— 만든 도구: ahnboat lab " + t.name + " " + t.version + " (" + t.date + ")" : ""; }
  /* 바닥글 맨 앞에 '도구 이름 버전 · 날짜 · 바뀐 점' 접기 상자를 넣는다 */
  function versionBox(el, id) {
    var t = tool(id); if (!el || !t) return;
    var d = document.createElement("details");
    d.className = "labver";
    d.innerHTML = "<summary><b>" + esc(t.name) + " " + esc(t.version) + "</b> · " + esc(t.date) + " · 바뀐 점</summary><ul>" +
      t.log.map(function (l) { return "<li><b>" + esc(l[0]) + "</b> <span>" + esc(l[1]) + "</span> — " + esc(l[2]) + "</li>"; }).join("") + "</ul>";
    el.insertBefore(d, el.firstChild);
  }

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function nav(el, cur, base) {
    if (!el) return;
    el.className = "labnav";
    var c = tool(cur);
    el.innerHTML = TOOLS.map(function (t) {
      return '<a href="' + base + t.href + '"' + (t.id === cur ? ' aria-current="page" class="on"' : "") + ">" + esc(t.id === "home" ? "🧪 " + t.name : t.short) + "</a>";
    }).join("") + (c ? '<span class="ver" title="' + esc(c.name + " " + c.version + " · " + c.date) + '">' + esc(c.version) + "</span>" : "");
  }

  /* ---------- 픽셀 캐릭터 (캐릭터 팩 lab4 동작 그림 가로 스트립) ---------- */
  var SHEETS = {
    doc:  { file: "doc_fight_d4_192.webp",  fw: 118, n: 8 },
    asst: { file: "asst_fight_a4_192.webp", fw: 119, n: 8 },
    sia:  { file: "sia_fight_s14_192.webp", fw: 98,  n: 8 },
    moa:  { file: "moa_fight_m14_192.webp", fw: 103, n: 8 },
    siaclap: { file: "sia_fight_s14_192.webp", fw: 98, n: 8 },
    moaclap: { file: "moa_fight_m14_192.webp", fw: 103, n: 8 },
    robo: { file: "robo_fight_r2_192.webp", fw: 120, n: 8 },
    fly:  { file: "fly_fight_f1_192.webp",  fw: 166, n: 8 },
    x1:   { file: "x1_crowd_x1a_192.webp",  fw: 119, n: 8 },
    x2:   { file: "x2_crowd_x2a_192.webp",  fw: 149, n: 8 },
    x3:   { file: "x3_crowd_x3a_192.webp",  fw: 171, n: 8 }
  };
  function sprites(base) {
    var FH = 192, FILL = 0.72, list = [];
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function draw(o) { o.el.style.backgroundPosition = (-Math.round(o.sh.fw * o.sc * (o.frames[o.i] - 1))) + "px 0"; }
    function layout() {
      list.forEach(function (o) {
        var st = o.el.closest(".stage"), u = Math.min(1.2, (st ? st.clientWidth : 780) / 780);
        var h = Math.round(118 * o.r / FILL * u), sc = h / FH;       // 박사(1.00)의 서 있는 키 ≈ 118px
        o.el.style.width = Math.round(o.sh.fw * sc) + "px"; o.el.style.height = h + "px";
        o.el.style.backgroundSize = Math.round(o.sh.fw * o.sh.n * sc) + "px " + h + "px";
        o.sc = sc; draw(o);
      });
    }
    document.querySelectorAll(".spr").forEach(function (el) {
      var sh = SHEETS[el.dataset.s]; if (!sh) return;
      var o = { el: el, sh: sh, r: parseFloat(el.dataset.r), frames: el.dataset.f.split(",").map(Number), i: 0, fps: parseFloat(el.dataset.fps || "0") };
      el.style.backgroundImage = "url(" + base + "assets/char/" + sh.file + ")";
      list.push(o);
      if (!reduce && o.fps > 0 && o.frames.length > 1) setInterval(function () { o.i = (o.i + 1) % o.frames.length; draw(o); }, 1000 / o.fps);
    });
    layout();
    window.addEventListener("resize", layout);
  }

  /* ---------- 개념 지도 색인 ---------- */
  var sxPromise = null;
  function loadSX(base) {
    if (!sxPromise) sxPromise = fetch(base + "feeds/search.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function (e) { sxPromise = null; throw e; });
    return sxPromise;
  }

  var STOP = "그렇다면 그러면 무엇 무엇이 것 것은 같다 같은 같은데 있을까 있다 있는 하는 한다 된다 되는 방식 방식으로 정도 많이 매우 구조가 추정할 수 다르고 다른 처럼 이런 그런 어떤 통해 대한 위한 관련 생각 아이디어 이것 그것 우리 내가 나는 경우 때문 때문에 하면 해서 보면 봐야 싶다 확인 검증 가능 가능한 가능할까 정말 아주 조금 거의 모든 각각 서로 사이 기존 전통적 일정 예산 목표 방법 배경 기대 효과 결과 내용 계획 운영 시범 단계 기간 감소 증가 개선 활용 필요 현황 문제 하루 종일 정도의 이번 다음 제안 제안서 과제 단위 자료 기록".split(" ");
  function toks(t) {
    var out = [];
    t.split(/[^0-9A-Za-z가-힣]+/).forEach(function (w) {
      if (!w) return;
      if (/^[가-힣]+$/.test(w) && w.length > 2) w = w.replace(/(으로|에서|에게|까지|부터|처럼|보다|이며|이고|이란|라는|하는|으로서|와의|과의|은|는|이|가|을|를|의|와|과|로|에|도|만)$/, "");
      if (w.length < 2 || STOP.indexOf(w) >= 0 || /^[0-9]/.test(w)) return;   // 숫자로 시작하는 낱말(3개월·2년)은 개념 이름이 아니다
      if (out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }

  /* 글(idea)에서 관련 개념 찾기. sel = {분야 번호: 1} (비어 있으면 모든 분야)
     돌려주는 것: [{c, sc, mine, rel, via, on}] — 직접 찾은 것 → 관계로 이어진 것 → 고르지 않은 분야 순 */
  function findConcepts(SX, idea, sel) {
    sel = sel || {};
    var tk = toks(idea), low = idea.toLowerCase();
    var seen = {}, res = [], W = {};
    tk.forEach(function (t) {   // 낱말 무게: 개념 이름에 드물게 나오는 낱말일수록 무겁게 (네트워크·학습처럼 흔한 낱말은 가볍게)
    var df = 0; SX.concepts.forEach(function (c) { if (c[0].indexOf(t) >= 0) df++; });
    W[t] = df === 0 ? 0 : df <= 3 ? 5 : df <= 12 ? 4 : df <= 40 ? 2 : 1;
    });
    SX.concepts.forEach(function (c) {
    var ko = c[0], en = (c[1] || "").toLowerCase(), def = c[3] || "", sc = 0, dhit = 0;
    if (ko.length >= 2 && idea.indexOf(ko) >= 0) sc += ko.length >= 3 ? 7 : 5;
    if (en.length >= 4 && low.indexOf(en) >= 0) sc += 4;
    tk.forEach(function (t) {
      if (ko.indexOf(t) >= 0) sc += W[t] + (ko === t ? 2 : 0);
      else if (/^[a-z]/i.test(t) && en.indexOf(t.toLowerCase()) >= 0) sc += 2;
      if (dhit < 2 && def.indexOf(t) >= 0 && (W[t] || 0) >= 2) { sc += 1; dhit++; }
    });
    if (!def || def === ko) sc -= 2;   // 정의가 없거나 이름을 되풀이한 개념은 근거로 약하니 뒤로
    if (/주판봇|초파리|대결에서|이 페이지의 예시|예시 단위/.test(def)) sc -= 4;   // 해설 페이지 안의 장면·예시 값은 일반 개념이 아니다
    if (sc < 4) return;
    var key = ko + "|" + c[4];
    if (seen[key]) return; seen[key] = 1;
    var mine = c[5].some(function (i) { return sel[i]; });
    res.push({ c: c, sc: sc + (mine ? 1 : 0), mine: mine });
    });
    res.sort(function (a, b) { return b.sc - a.sc || a.c[0].length - b.c[0].length; });
    var anySel = Object.keys(sel).length > 0;
    var direct = res.filter(function (r) { return r.mine || !anySel; }).slice(0, 12);
    var otherF = anySel ? res.filter(function (r) { return !r.mine; }).slice(0, 6) : [];
    // 관계로 이어진 개념: 위쪽 직접 찾은 개념 8개의 이웃 (아이디어에 쓰지 않은 낱말의 개념을 찾는다)
    var have = {}, nbs = {};
    direct.concat(otherF).forEach(function (r) { have[r.c[0] + "|" + r.c[4]] = 1; });
    var PRI = { "관련": 0, "먼저 알아야 함": 1, "상위 개념": 2, "대비": 2 };
    direct.slice(0, 8).forEach(function (r, rank) {
    var taken = 0;   // 개념 하나에서 이웃은 둘까지 (이웃이 많은 개념이 자리를 독차지하지 않게)
    (r.c[6] || []).slice().sort(function (a, b) { return (PRI[a[1]] === undefined ? 3 : PRI[a[1]]) - (PRI[b[1]] === undefined ? 3 : PRI[b[1]]); })
    .forEach(function (e) {
      if (taken >= 2) return;
      var c = SX.concepts[e[0]]; if (!c || !c[3]) return;
      var k = c[0] + "|" + c[4]; if (have[k]) return;
      var mine = c[5].some(function (i) { return sel[i]; }) || !anySel;
      if (!mine) return;
      if (!nbs[k]) taken++;
      var x = nbs[k] || (nbs[k] = { c: c, sc: 0, mine: true, rel: true, via: [], pri: 9, rank: rank });
      var pr = PRI[e[1]] === undefined ? 3 : PRI[e[1]];
      x.sc += 2; x.pri = Math.min(x.pri, pr); if (x.via.length < 2) x.via.push(r.c[0] + " → " + e[1]);
    });
    });
    var rel = Object.keys(nbs).map(function (k) { return nbs[k]; })
    .sort(function (a, b) { return b.sc - a.sc || a.pri - b.pri || a.rank - b.rank; }).slice(0, 8);
    rel.forEach(function (r) { r.on = r.sc >= 4; });
    direct.concat(otherF).forEach(function (r) { r.on = true; });
    return direct.concat(rel, otherF);
  }

  /* AI 답의 연구실 링크 대조. 돌려주는 것: {html, ok, mid, bad, urls, nFeed, nGen, noLink} */
  function checkLinks(SX, t) {
    var re = /https?:\/\/adminmrobo\.github\.io\/[^\s)\]>"'`,]+/g, m, urls = [], seen = {};
    while ((m = re.exec(t))) {
    var u = m[0].replace(/[.;:!?]+$/, ""), clean = u.replace(/\?[^#]*/, "");
    if (!seen[clean]) { seen[clean] = 1; urls.push({ raw: u, clean: clean, utm: u !== clean }); }
    }
    var byUrl = {};
    SX.concepts.forEach(function (c) { (byUrl[c[4]] = byUrl[c[4]] || []).push(c[0]); });
    var ok = 0, mid = 0, bad = 0, rows = urls.map(function (x) {
    var page = x.clean.split("#")[0], anc = x.clean.indexOf("#") >= 0 ? "#" + x.clean.split("#")[1] : "";
    var pa = SX.pages[page], st, cls, note;
    if (byUrl[x.clean]) { st = "있음"; cls = "ok"; ok++; note = byUrl[x.clean].slice(0, 4).join(", "); }
    else if (pa && pa.indexOf(anc) >= 0) { st = "있음"; cls = "ok"; ok++; note = anc ? "그 위치에 개념이 걸려 있음" : "연구실 페이지"; }
    else if (pa) { st = "위치 확인 필요"; cls = "mid"; mid++; note = "페이지는 있지만 " + anc + " 위치에는 개념이 없음"; }
    else if (x.clean.indexOf("/ahnboat_ontology_feed/") >= 0) { st = "피드 주소"; cls = "ok"; ok++; note = "근거 피드 자체"; }
    else { st = "없는 주소"; cls = "bad"; bad++; note = "개념 지도에 없는 주소 — 지어낸 출처일 수 있음"; }
    return "<tr><td class=\"st " + cls + "\">" + st + "</td><td><a href=\"" + esc(x.clean) + "\" target=\"_blank\" rel=\"noopener\"><code>" +
      esc(x.clean.replace("https://adminmrobo.github.io/", "")) + "</code></a>" + (x.utm ? " <small class=\"note\">(추적 꼬리표는 떼고 확인)</small>" : "") + "</td><td>" + esc(note) + "</td></tr>";
    });
    var nFeed = (t.match(/\[피드\]/g) || []).length, nGen = (t.match(/\[일반 지식/g) || []).length;
    var noLink = t.split("\n").filter(function (l) { return l.indexOf("[피드]") >= 0 && !/adminmrobo\.github\.io/.test(l); }).length;
    var h = '<div class="tally"><span>[피드] 표시 ' + nFeed + '번</span><span>[일반 지식] 표시 ' + nGen + '번</span><span>연구실 링크 ' + urls.length +
    '개</span><span class="ok">있음 ' + ok + '</span><span class="mid">위치 확인 ' + mid + '</span><span class="bad">없는 주소 ' + bad + '</span></div>';
    if (urls.length) h += '<table><thead><tr><th>판정</th><th>링크</th><th>내용</th></tr></thead><tbody>' + rows.join("") + "</tbody></table>";
    return { html: h, ok: ok, mid: mid, bad: bad, urls: urls, nFeed: nFeed, nGen: nGen, noLink: noLink };
  }

  /* ---------- 첨부·사용법 (v1.4 공통) ----------
     원칙: 지시문 안에는 AI에게 하는 말만, 사람에게 하는 안내는 지시문 바깥(사용법 카드)에.
     첨부 범위: 논문은 초록, 제안서는 요약·개요 … 분량이 A4 2장(약 4,000자) 이내면 본문 전체. */
  var AIS = ["ChatGPT", "Claude", "Gemini", "Grok", "Copilot", "Qwen", "DeepSeek", "뤼튼"];
  var FULL_MAX = 4000;
  var KINDS = {
    paper:       { name: "논문",            part: "초록(Abstract)" },
    proposal:    { name: "제안서",          part: "요약·개요" },
    improvement: { name: "사내 개선안",     part: "1쪽 요약" },
    lecture:     { name: "강의안",          part: "강의 개요·강의계획서" },
    idea:        { name: "아이디어 메모",   part: "메모 전체" },
    design:      { name: "도안",            part: "도안 그림과 설명 1쪽" },
    ref:         { name: "참고 자료(논문·기사·보고서)", part: "초록·개요" }
  };
  var attN = 0;
  function attachUI(el, opt) {
    if (!el) return null;
    opt = opt || {};
    var n = ++attN, kinds = opt.kinds || Object.keys(KINDS), kind = opt.kind || kinds[0];
    var nm = "att" + n;
    el.className = (el.className ? el.className + " " : "") + "labatt";
    el.innerHTML =
      '<div class="lab-row"><b>' + esc(opt.label || "첨부") + '</b>' +
        '<label><input type="radio" name="' + nm + 'm" value="none"' + (opt.mode === "none" ? " checked" : "") + '> 첨부 없음</label>' +
        '<label><input type="radio" name="' + nm + 'm" value="file"' + (opt.mode === "file" ? " checked" : "") + '> 파일로 첨부</label>' +
        '<label><input type="radio" name="' + nm + 'm" value="paste"' + (opt.mode === "paste" ? " checked" : "") + '> 본문 붙여넣기 <small>(첨부가 안 되는 AI용)</small></label></div>' +
      '<div class="lab-more">' +
        '<div class="lab-row"><label>종류 <select data-k="kind">' + kinds.map(function (k) { return '<option value="' + k + '"' + (k === kind ? " selected" : "") + ">" + esc(KINDS[k].name) + "</option>"; }).join("") + '</select></label>' +
        '<label>범위 <select data-k="scope"><option value="part"></option><option value="full">본문 전체 (A4 2장·약 4,000자 이내일 때)</option></select></label></div>' +
        '<div class="lab-row lab-file"><label style="flex:1">파일 이름 <input type="text" data-k="file" placeholder="예: 초록_변동성분해.pdf (AI가 어떤 파일을 봐야 하는지 알려 줍니다)"></label></div>' +
        '<div class="lab-paste"><textarea data-k="text" placeholder="초록·개요를 붙여 넣으세요. 분량이 A4 2장(약 4,000자) 이내면 본문 전체도 됩니다."></textarea><div class="note" data-k="cnt"></div></div>' +
        '<p class="note lab-rule"></p>' +
        '<p class="note lab-sec">⚠ AI 대화창에 첨부하거나 붙여 넣은 글은 그 AI 서비스로 보내집니다(이 페이지의 확인 도우미와 다릅니다). 미공개 원고·회사 문서는 올려도 되는지 먼저 확인하고, 어려우면 민감한 부분을 지운 판을 쓰세요.</p>' +
      '</div>';
    var q = function (k) { return el.querySelector('[data-k="' + k + '"]'); };
    function mode() { var r = el.querySelector('input[name="' + nm + 'm"]:checked'); return r ? r.value : "none"; }
    function draw() {
      var m = mode(), k = KINDS[q("kind").value] || KINDS.ref, len = q("text").value.trim().length;
      q("scope").options[0].textContent = k.part + " (권장)";
      el.querySelector(".lab-more").style.display = m === "none" ? "none" : "";
      el.querySelector(".lab-file").style.display = m === "file" ? "" : "none";
      el.querySelector(".lab-paste").style.display = m === "paste" ? "" : "none";
      el.querySelector(".lab-rule").textContent = "첨부 규칙: " + k.name + " → " + k.part + "만 첨부하세요. 분량이 A4 2장(약 4,000자) 이내라면 본문 전체를 첨부해도 됩니다. 그보다 길면 AI가 앞부분만 읽고 답할 수 있습니다.";
      var c = q("cnt");
      c.textContent = len ? len.toLocaleString() + "자" + (len > FULL_MAX ? " — 4,000자를 넘었어요. 본문 전체 대신 " + k.part + "만 붙이는 편이 안전해요." : "") : "";
      c.className = "note" + (len > FULL_MAX ? " lab-warn" : "");
    }
    function state() {
      var k = q("kind").value, sc = q("scope").value;
      return { mode: mode(), kind: k, kindName: (KINDS[k] || KINDS.ref).name, scope: sc,
               scopeName: sc === "full" ? "본문 전체" : (KINDS[k] || KINDS.ref).part,
               file: q("file").value.trim(), text: q("text").value.trim(), role: opt.role || "검토 대상", label: opt.label || "첨부" };
    }
    el.addEventListener("input", function () { draw(); if (opt.onChange) opt.onChange(); });
    el.addEventListener("change", function () { draw(); if (opt.onChange) opt.onChange(); });
    draw();
    return { el: el, state: state, setKind: function (k) { if (KINDS[k] && kinds.indexOf(k) >= 0) { q("kind").value = k; draw(); } },
             setText: function (t) { q("text").value = t || ""; draw(); } };
  }
  /* 지시문 맨 앞 머리말. items: [{label, role, mode:'file'|'paste'|'inline'|'none', file, kindName, scopeName, need}] */
  /* 받침 따라 '이야/야' */
  function iya(w) { var c = String(w).charCodeAt(String(w).length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? "이야" : "야"); }
  function promptHead(id, items, basis, opt) {
    opt = opt || {};
    var t = tool(id), L = [];
    L.push("[생성 AI에게] 이 글은 ahnboat 연구실 도구함 「" + (t ? t.name : "도구") + "」가 만든 지시문이야. 사람이 복사해서 그대로 붙여 넣은 것이니, 이 글 전체를 너에게 주는 과제로 읽어 줘.");
    var real = (items || []).filter(function (a) { return a && a.mode && a.mode !== "none"; });
    var need = (items || []).filter(function (a) { return a && a.need && (!a.mode || a.mode === "none"); });
    L.push("", "[첨부 확인]");
    if (!real.length && !need.length) {
      L.push("- 첨부파일: 없음. 첨부를 찾지 말고 이 글만으로 답해 줘." + (opt.inlineNote ? " " + opt.inlineNote : ""));
      return L.join("\n") + "\n\n";
    }
    real.forEach(function (a, i) {
      var what = (a.kindName ? a.kindName + " " : "") + (a.scopeName || "");
      if (a.mode === "file") L.push("- 첨부 " + (i + 1) + " (" + a.role + "): " + what.trim() + " — 이 메시지에 파일로 첨부했어" + (a.file ? " (파일 이름: " + a.file + ")" : "") + ".");
      else if (a.mode === "paste") L.push("- 첨부 " + (i + 1) + " (" + a.role + "): " + what.trim() + " — 파일 대신 이 글 맨 아래 [첨부 본문]에 붙여 넣었어.");
      else if (a.mode === "inline") L.push("- 첨부 " + (i + 1) + " (" + a.role + "): " + what.trim() + " — 이 글 안 [" + (a.block || "첨부 본문") + "]에 함께 넣었어.");
    });
    need.forEach(function (a) { L.push("- " + a.label + ": 첨부했다고 표시하지 않았어. 첨부된 문서가 보이지 않으면 답하지 말고 첨부해 달라고 말해 줘."); });
    L.push("- 답하기 전에 첨부부터 열어 확인해. 열지 못했거나 일부만 읽었다면 추측해서 답하지 말고, 답 첫 줄에 '첨부 확인 불가' 또는 '첨부 일부만 확인'이라고 쓰고 무엇을 읽지 못했는지 알려 줘.");
    var role = (real[0] || need[0] || {}).role || "검토 대상";
    if (basis) L.push("- 기준과 대상을 섞지 마. 판단 기준은 " + basis + "이고, 첨부는 " + iya(role) + ".");
    if (!opt.noTag) L.push("- 첨부에서 가져온 내용에는 [첨부] 표시와 위치(쪽·장·절·문단)를 붙여 줘.");
    else L.push("- 첨부 내용을 반영하되, 돌려줄 결과물 안에는 [첨부] 같은 표시를 넣지 마.");
    return L.join("\n") + "\n\n";
  }
  function attachBody(st) {
    if (!st || st.mode !== "paste") return "";
    return "\n[첨부 본문 — " + st.kindName + " " + st.scopeName + "]\n" + (st.text || "(여기에 붙여 넣을 글이 비어 있어요)") + "\n";
  }
  /* 사람용 사용법 카드 — 지시문 바깥에 둔다 */
  function howto(el, opt) {
    if (!el) return null;
    opt = opt || {};
    el.className = (el.className ? el.className + " " : "") + "labhow";
    el.innerHTML = '<div class="lab-hd"><b>사람용 사용법</b><span class="note">이 안내는 지시문에 들어가지 않아요</span></div><ol>' +
      '<li>' + esc(opt.copy || "'지시문 복사'") + '를 누릅니다.</li>' +
      '<li>평소 쓰는 생성 AI 대화창을 엽니다 — ' + AIS.map(function (a) { return "<b>" + esc(a) + "</b>"; }).join(" · ") + ' 등 어느 것이든 됩니다.</li>' +
      '<li data-att>첨부할 파일이 있으면 <b>먼저</b> 대화창에 첨부합니다.</li>' +
      '<li>같은 메시지에 지시문을 붙여 넣고 보냅니다. 첨부와 지시문을 따로 보내면 AI가 첨부를 보기 전에 답할 수 있어요.</li>' +
      '<li>' + esc(opt.after || "받은 답을 아래 확인 도우미에 붙여 넣어 확인합니다.") + '</li></ol>' +
      '<p class="note">AI가 "첨부 확인 불가"라고 답하면, 첨부 고르기에서 <b>본문 붙여넣기</b>로 바꾼 뒤 지시문을 다시 복사해 붙이세요.</p>';
    var li = el.querySelector("[data-att]");
    return { update: function (has) { li.innerHTML = has ? "첨부할 파일을 <b>먼저</b> 대화창에 첨부합니다. (지시문에 파일 이름이 적혀 있어요)" : "<s>파일 첨부</s> — 이번에는 첨부가 없거나 본문이 지시문 안에 들어 있어서 건너뜁니다."; } };
  }

  /* ---------- 퍼 가기 막대 (v1.6 공통) ----------
     복사·휴대폰 공유(카카오톡·WhatsApp 등으로)·공유 링크·AI에게 주소로 건네기를 한 줄에 두고, 누를 때마다 GoatCounter 이벤트로 셉니다.
     합계는 GoatCounter의 공개 방문 수(visitor counter) 설정이 켜져 있을 때 https://ahnboat.goatcounter.com/counter/<이벤트>.json 에서 읽습니다.
     읽지 못하면 이 브라우저에서 센 수만 보여 줍니다. 퍼 간 글 내용은 어디에도 보내지 않습니다(이벤트 이름만 셈). */
  var GC = "https://ahnboat.goatcounter.com";
  var SHARE_KINDS = { copy: "복사", share: "휴대폰 공유", link: "공유 링크", guide: "AI에게 주소로", open: "AI 열기" };
  function shareEvent(tool, kind) { return "share-" + tool + "-" + kind; }
  function countShare(tool, kind) {
    var ev = shareEvent(tool, kind);
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: ev, title: "퍼 가기 · " + tool + " · " + (SHARE_KINDS[kind] || kind), event: true }); } catch (e) {}
    try { var k = "ahnboat_" + ev; localStorage.setItem(k, String((+localStorage.getItem(k) || 0) + 1)); } catch (e) {}
  }
  function readShare(tool, kinds) {
    return Promise.all(kinds.map(function (kd) {
      return fetch(GC + "/counter/" + encodeURIComponent(shareEvent(tool, kd)) + ".json", { cache: "no-store" })
        .then(function (r) { if (r.status === 404) return 0; if (!r.ok) throw new Error(r.status); return r.json().then(function (j) { return +String(j.count || "0").replace(/[^0-9]/g, "") || 0; }); });
    })).then(function (arr) { var o = { total: 0, by: {} }; kinds.forEach(function (kd, i) { o.by[kd] = arr[i]; o.total += arr[i]; }); o.global = true; return o; })
      .catch(function () {
        var o = { total: 0, by: {}, global: false };
        kinds.forEach(function (kd) { var n = 0; try { n = +localStorage.getItem("ahnboat_" + shareEvent(tool, kd)) || 0; } catch (e) {} o.by[kd] = n; o.total += n; });
        return o;
      });
  }
  function copyText(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
    return new Promise(function (ok, no) { try { var ta = document.createElement("textarea"); ta.value = s; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); ok(); } catch (e) { no(e); } });
  }
  /* opt: { tool, title, text(): 퍼 갈 글, link(): 공유 주소, guide(): AI에게 건넬 글, opens: [{name, url, note}] } */
  function shareBar(el, opt) {
    if (!el) return null;
    var kinds = ["copy", "share", "link", "guide", "open"];
    var canShare = !!(navigator.share);
    el.className = (el.className ? el.className + " " : "") + "labshare";
    el.innerHTML = '<div class="lab-hd"><b>퍼 가기</b><span class="note" data-n>퍼 간 횟수 세는 중…</span></div>' +
      '<div class="lab-btns"><button type="button" data-k="copy">📋 복사</button>' +
      '<button type="button" data-k="share"' + (canShare ? "" : " hidden") + '>📱 휴대폰으로 보내기 <small>카카오톡·WhatsApp…</small></button>' +
      '<button type="button" data-k="link">🔗 공유 링크 복사</button>' +
      (opt.guide ? '<button type="button" data-k="guide">🤖 AI에게 가이드 주소로 건네기</button>' : "") + "</div>" +
      ((opt.opens || []).length ? '<div class="lab-opens">' + opt.opens.map(function (o, i) {
        return o.url ? '<a href="' + esc(o.url) + '" target="_blank" rel="noopener" data-open="' + i + '">' + esc(o.name) + ' 열기 ↗</a>' : '<span title="' + esc(o.note || "") + '">' + esc(o.name) + "</span>";
      }).join("") + '<span class="note">AI 이름을 누르면 글을 먼저 복사한 뒤 새 창으로 엽니다. 대화창에 붙여 넣으세요.</span></div>' : "") +
      '<div class="lab-msg note" data-msg></div>';
    var msg = el.querySelector("[data-msg]"), nEl = el.querySelector("[data-n]");
    function say(s) { msg.textContent = s; clearTimeout(say.t); say.t = setTimeout(function () { msg.textContent = ""; }, 4000); }
    function refresh() {
      readShare(opt.tool, kinds).then(function (o) {
        nEl.innerHTML = (o.global ? "지금까지 모두 <b>" + o.total.toLocaleString() + "</b>번 퍼 갔어요" : "이 브라우저에서 <b>" + o.total + "</b>번 퍼 갔어요") +
          (function () { var parts = kinds.filter(function (k) { return o.by[k]; }).map(function (k) { return SHARE_KINDS[k] + " " + o.by[k]; }); return parts.length ? " <small>(" + parts.join(" · ") + ")</small>" : ""; })();
      });
    }
    function bump(kind) { countShare(opt.tool, kind); setTimeout(refresh, 1500); }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k], a[data-open]"); if (!b) return;
      if (b.dataset.open !== undefined) { copyText(opt.text()).then(function () { say("복사했어요. 열린 창의 대화창에 붙여 넣으세요."); }); bump("open"); return; }
      var k = b.dataset.k;
      if (k === "copy") copyText(opt.text()).then(function () { say("복사했어요. 쓰는 AI 대화창에 붙여 넣으세요."); bump("copy"); });
      if (k === "link") copyText(opt.link()).then(function () { say("공유 링크를 복사했어요. 받은 사람은 같은 주문서로 열어 볼 수 있어요."); bump("link"); });
      if (k === "guide") copyText(opt.guide()).then(function () { say("복사했어요. 웹을 읽을 수 있는 AI(에이전트)는 가이드 주소를 직접 읽고 따라 합니다."); bump("guide"); });
      if (k === "share") navigator.share({ title: opt.title, text: opt.text(), url: opt.link() }).then(function () { bump("share"); }).catch(function () {});
    });
    refresh();
    return { refresh: refresh };
  }

  window.LabKit = { TOOLS: TOOLS, tool: tool, ver: ver, stamp: stamp, versionBox: versionBox, nav: nav, sprites: sprites, loadSX: loadSX, findConcepts: findConcepts, checkLinks: checkLinks, toks: toks, esc: esc,
    AIS: AIS, KINDS: KINDS, attachUI: attachUI, promptHead: promptHead, attachBody: attachBody, howto: howto,
    shareBar: shareBar, countShare: countShare, readShare: readShare, copyText: copyText };
})();
