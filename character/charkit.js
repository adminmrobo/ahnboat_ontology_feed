/* charkit.js — 캐릭터 프롬프트 만들기 핵심 코드 (화면과 분리, Node에서도 require 가능)
   근거: 구조 먼저 그리기 연구실 11 · 캐릭터 디자인편(주문서 → 실루엣 → 조형 정리 → 색 → 2면도와 자세 → 런웨이 규칙 카드)
   https://adminmrobo.github.io/drawing_lab_11/
   하는 일: 주문서(order) → ① 설계 요약(아웃라인 글) ② 다섯 줄 점검(10점) ③ 2단계 프롬프트(회색 아웃라인 → 색) ④ 글 AI용 설정표 요청문 ⑤ 공유 링크 */
(function (root) {
  "use strict";
  var VERSION = "v1.0";
  var GUIDE = "https://adminmrobo.github.io/ahnboat_ontology_feed/character/guide.txt";
  var PAGE = "https://adminmrobo.github.io/ahnboat_ontology_feed/character/";

  var SUBJECT = {
    woman: { ko: "성인 여성", en: "an adult woman" },
    man:   { ko: "성인 남성", en: "an adult man" },
    any:   { ko: "성인", en: "an adult character" }
  };
  var HEADS = {
    "7": { ko: "약 7두신 성인 비율", en: "about seven heads tall with adult proportions" },
    "3": { ko: "2~3두신 꼬마 체형(아크릴 스탠드·피규어 같은 물건으로)", en: "a super-deformed 2–3 heads tall version shown as a small acrylic stand figure (an object, not a living person)" }
  };
  var FRAME = {
    slim:   { ko: "마른 체격", en: "slim build" },
    normal: { ko: "보통 체격", en: "average build" },
    sturdy: { ko: "다부진 체격", en: "sturdy, broad-shouldered build" }
  };
  var OUTFIT = {
    robe:  { ko: "발목까지 오는 긴 로브", en: "an ankle-length robe" },
    cape:  { ko: "튜닉과 바지 위에 걸친 망토", en: "a cape over a tunic and trousers" },
    dress: { ko: "무릎 길이 원피스", en: "a knee-length dress" },
    pants: { ko: "재킷과 바지", en: "a jacket and trousers" },
    armor: { ko: "튜닉 위 가벼운 갑옷", en: "light armor over a tunic" }
  };
  var SPOT = {
    head:  { ko: "머리 위", en: "on top of the head" },
    right: { ko: "오른손(보는 쪽에서 왼쪽)", en: "held in the character's RIGHT hand (viewer's left)" },
    left:  { ko: "왼손(보는 쪽에서 오른쪽)", en: "held in the character's LEFT hand (viewer's right)" },
    back:  { ko: "등 뒤", en: "on the back, sticking out behind the shoulders" },
    waist: { ko: "허리", en: "at the waist" },
    none:  { ko: "정하지 않음", en: "" }
  };
  var SHAPE = {
    round:  { ko: "둥근", en: "big round" },
    pointy: { ko: "뾰족한", en: "big pointed" },
    long:   { ko: "긴", en: "long" },
    wide:   { ko: "넓은", en: "wide" }
  };
  var ARMS = {
    down:  { ko: "팔을 편하게 내림", en: "arms relaxed at the sides" },
    cross: { ko: "팔짱", en: "arms crossed" },
    hip:   { ko: "한 손을 허리에", en: "one hand on the hip" },
    wave:  { ko: "한 손을 들어 인사", en: "one hand raised in a greeting wave" },
    hold:  { ko: "두 손으로 소품을 듦", en: "both hands holding the main prop in front" }
  };
  var EXPR = {
    calm:  { ko: "차분함", en: ["a calm, neutral face", "a calm face with soft eyes", "a serene, composed face"] },
    joy:   { ko: "기쁨", en: ["a faint smile", "a clear, friendly smile", "a big open-mouthed laugh"] },
    proud: { ko: "자신감", en: ["a slight confident smirk", "a confident smile with the chin slightly raised", "a bold, beaming proud grin"] },
    wow:   { ko: "놀람", en: ["slightly raised eyebrows", "wide eyes and a small open mouth", "very wide eyes, mouth open in a big gasp"] },
    shy:   { ko: "수줍음", en: ["a shy small smile", "a shy smile with light blush, eyes looking aside", "a flustered blushing face, eyes looking away"] },
    firm:  { ko: "결의", en: ["a quietly determined look", "a determined look with firm eyebrows", "an intense, fiercely determined look"] }
  };
  var LV = { "1": "약", "2": "중", "3": "강" };
  var STYLE = {
    pixel: { ko: "16비트 RPG 픽셀아트", en: "16-bit RPG pixel art, crisp pixels, clean limited palette" },
    cel:   { ko: "셀 애니메이션풍", en: "clean cel-shaded anime style, flat colors, clear line art" },
    semi:  { ko: "실사에 가까운 애니", en: "semi-realistic anime illustration, soft lighting, still clearly drawn (not a photo)" },
    story: { ko: "동화 수채화", en: "storybook watercolor illustration, soft edges" }
  };

  var DEFAULT = {
    name: "", one: "", oneEn: "", personality: "", personalityEn: "", subject: "any", heads: "7", frame: "normal", outfit: "cape",
    rep: "", item: "", itemEn: "", spot: "right", shape: "round", orn: 7,
    base: { name: "크림색", en: "cream", hex: "#efe6d2", pct: 70, where: "튜닉과 바지", whereEn: "tunic and trousers" },
    sec:  { name: "하늘색", en: "sky blue", hex: "#7fb8e6", pct: 25, where: "망토", whereEn: "the cape" },
    acc:  { name: "금색", en: "gold", hex: "#e0a92e", where: "작은 장식과 눈", whereEn: "small ornaments and the eyes" },
    angle: 15, arms: "down", expr: "joy", lv: "2", style: "pixel", marks: "", marksEn: ""
  };

  var PRESETS = {
    knight: { name: "별빛 견습 기사", one: "작은 마을을 지키는 견습 기사", oneEn: "an apprentice knight who guards a small village", personality: "다정함, 성실함, 겁이 조금 많음", personalityEn: "kind, diligent, a little timid",
      subject: "woman", heads: "7", frame: "normal", outfit: "armor", rep: "하늘색", item: "방패", itemEn: "shield", spot: "right", shape: "round", orn: 7,
      base: { name: "크림색", en: "cream", hex: "#efe6d2", pct: 70, where: "튜닉과 갑옷", whereEn: "the tunic and armor" },
      sec:  { name: "하늘색", en: "sky blue", hex: "#7fb8e6", pct: 25, where: "방패와 소매", whereEn: "the shield and sleeves" },
      acc:  { name: "금색", en: "gold", hex: "#e0a92e", where: "방패의 별 장식과 눈", whereEn: "the star studs on the shield and the eyes" },
      angle: 15, arms: "down", expr: "firm", lv: "2", style: "pixel", marks: "짧은 갈색 머리, 앞머리 한쪽에 하늘색 핀 하나", marksEn: "short brown hair, one sky-blue hairpin on one side of the bangs" },
    mage: { name: "밤하늘 마법사", one: "별자리를 읽는 조용한 마법사", oneEn: "a quiet mage who reads the constellations", personality: "침착함, 똑똑함, 은근히 장난스러움", personalityEn: "calm, clever, secretly playful",
      subject: "any", heads: "7", frame: "slim", outfit: "cape", rep: "검정", item: "망토 깃", itemEn: "cape collar", spot: "back", shape: "wide", orn: 6,
      base: { name: "검정", en: "black", hex: "#25262d", pct: 70, where: "망토와 옷", whereEn: "the cape and clothes" },
      sec:  { name: "은색", en: "silver", hex: "#c9cdd6", pct: 25, where: "망토 안감과 작은 별", whereEn: "the cape lining and tiny stars" },
      acc:  { name: "보라", en: "violet", hex: "#8a5cd6", where: "눈과 깃의 보석 하나", whereEn: "only the eyes and one small gem at the collar" },
      angle: 10, arms: "cross", expr: "proud", lv: "1", style: "pixel", marks: "긴 흑발, 은색 귀걸이 한 쌍", marksEn: "long straight black hair, a pair of small silver earrings" },
    fairy: { name: "정원 요정 우편배달부", one: "꽃씨 편지를 나르는 우편배달부", oneEn: "a mail carrier who delivers flower-seed letters", personality: "명랑함, 부지런함, 덜렁댐", personalityEn: "cheerful, hardworking, a bit clumsy",
      subject: "woman", heads: "7", frame: "slim", outfit: "dress", rep: "연두", item: "꽃 모자", itemEn: "flower hat", spot: "head", shape: "round", orn: 8,
      base: { name: "연두", en: "light green", hex: "#9cc59a", pct: 70, where: "원피스와 모자", whereEn: "the dress and hat" },
      sec:  { name: "흰색", en: "white", hex: "#f7f4ec", pct: 25, where: "앞치마와 편지 가방", whereEn: "the apron and letter bag" },
      acc:  { name: "주황", en: "orange", hex: "#e8743b", where: "모자의 꽃 한 송이와 눈", whereEn: "one flower on the hat and the eyes" },
      angle: 20, arms: "wave", expr: "joy", lv: "3", style: "cel", marks: "재빛 베이지 단발, 주근깨", marksEn: "ash-beige bob haircut, freckles" }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function norm(o) {
    var d = clone(DEFAULT); o = o || {};
    Object.keys(d).forEach(function (k) {
      if (o[k] === undefined || o[k] === null) return;
      if (typeof d[k] === "object") Object.keys(d[k]).forEach(function (j) { if (o[k][j] !== undefined) d[k][j] = o[k][j]; });
      else d[k] = o[k];
    });
    d.orn = clampInt(d.orn, 0, 20); d.angle = clampInt(d.angle, 0, 45);
    d.base.pct = clampInt(d.base.pct, 0, 100); d.sec.pct = clampInt(d.sec.pct, 0, 100 - d.base.pct);
    return d;
  }
  function clampInt(v, a, b) { v = Math.round(+v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function accPct(o) { return Math.max(0, 100 - o.base.pct - o.sec.pct); }
  function t(s) { return String(s == null ? "" : s).trim(); }

  /* 밝기 (흑백으로 바꿨을 때) 0~1 */
  function lum(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(t(hex)); if (!m) return 0.5;
    var n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  /* ---------- 다섯 줄 점검: ○2 △1 ×0, 10점 만점 (런웨이 심사 방식) ---------- */
  function check(o) {
    o = norm(o);
    var L = [];
    var hasItem = t(o.item) !== "", hasSpot = o.spot !== "none";
    L.push({ id: "one", who: "하루 · 형태", name: "튀는 곳은 하나",
      mark: hasItem && hasSpot ? 2 : (hasItem || hasSpot ? 1 : 0),
      why: hasItem && hasSpot ? "‘" + t(o.item) + "’ 하나만 실루엣 밖으로 나옵니다." : "튀는 곳(소품 이름과 위치)을 하나 정하면 검게 칠해도 누구인지 보입니다." });
    var n = o.orn;
    L.push({ id: "orn", who: "하루 · 형태", name: "장식 5~9개, 튀는 곳 곁에",
      mark: n >= 5 && n <= 9 ? 2 : ((n >= 3 && n <= 12) ? 1 : 0),
      why: n >= 5 && n <= 9 ? "장식 " + n + "개 — 알맞습니다." : (n < 5 ? "장식 " + n + "개 — 조금 심심할 수 있어요. 5~9개가 기준입니다." : "장식 " + n + "개 — 많으면 멀리서 얼룩처럼 보여요. 5~9개로 줄여 보세요.") });
    var a = accPct(o), dev = Math.abs(o.base.pct - 70) + Math.abs(o.sec.pct - 25) + Math.abs(a - 5);
    L.push({ id: "ratio", who: "시아 · 표현", name: "색은 세 가지, 70·25·5",
      mark: dev <= 10 ? 2 : (dev <= 20 ? 1 : 0), dev: dev,
      why: "벗어난 정도 |" + o.base.pct + "−70| + |" + o.sec.pct + "−25| + |" + a + "−5| = " + dev + (dev <= 10 ? " (10 이하, 정리되어 보임)" : " (10 이하로 줄이면 정리되어 보입니다)") });
    var d = Math.abs(lum(o.base.hex) - lum(o.sec.hex));
    L.push({ id: "gray", who: "시아 · 표현", name: "흑백에서도 바탕과 보조가 갈리게",
      mark: d >= 0.25 ? 2 : (d >= 0.12 ? 1 : 0), diff: Math.round(d * 100),
      why: "흑백으로 바꿨을 때 밝기 차이 " + Math.round(d * 100) + "%" + (d >= 0.25 ? " — 또렷하게 갈립니다." : " — 25% 이상 벌어지게 바탕이나 보조를 더 밝게/어둡게 바꿔 보세요.") });
    L.push({ id: "pose", who: "시아 · 표현", name: "몸은 정면(20° 안쪽), 팔·손으로 성격",
      mark: o.angle <= 20 ? 2 : (o.angle <= 30 ? 1 : 0),
      why: "몸통 " + o.angle + "°" + (o.angle <= 20 ? " — 의상이 다 보입니다." : " — 많이 돌리면 의상이 가려집니다. 20° 안쪽이 기준입니다.") });
    var score = L.reduce(function (s, l) { return s + l.mark; }, 0);
    var marks = t(o.marks) !== "";
    return { lines: L, score: score, max: 10, marks: marks,
      marksWhy: marks ? "외형 고정값이 있어 다시 그려도 같은 캐릭터로 보입니다." : "모아 · 마감: 외형 고정값(머리색·표식 1~3가지)을 적으면 그릴 때마다 얼굴이 바뀌지 않습니다." };
  }
  var SIGN = ["×", "△", "○"];

  /* ---------- 설계 요약 (사람이 먼저 보는 아웃라인 글) ---------- */
  function outline(o) {
    o = norm(o);
    var a = accPct(o);
    var expr = EXPR[o.expr] || EXPR.calm;
    return [
      "한마디로: " + (t(o.one) || "(한마디로 하면 — 아직 비어 있음)") + (t(o.name) ? " — " + t(o.name) : ""),
      "성격: " + (t(o.personality) || "(성격 세 낱말)"),
      "체형: " + SUBJECT[o.subject].ko + ", " + HEADS[o.heads].ko + ", " + FRAME[o.frame].ko,
      "의상: " + OUTFIT[o.outfit].ko,
      "대표색: " + (t(o.rep) || o.sec.name) + " (보조색 25% 자리에 쓰면 정리됨)",
      "실루엣: 튀는 곳 하나 — " + (t(o.item) ? SHAPE[o.shape].ko + " " + t(o.item) : "(소품 미정)") + ", " + SPOT[o.spot].ko + " · 장식 " + o.orn + "개는 그 곁에",
      "색: 바탕 " + o.base.name + " " + o.base.pct + "% (" + o.base.where + ") · 보조 " + o.sec.name + " " + o.sec.pct + "% (" + o.sec.where + ") · 강조 " + o.acc.name + " " + a + "% (" + o.acc.where + ")",
      "자세: 몸통 " + o.angle + "° · " + ARMS[o.arms].ko + " · 표정 " + expr.ko + " " + LV[o.lv],
      "화풍: " + STYLE[o.style].ko,
      "외형 고정값: " + (t(o.marks) || "(없음)")
    ];
  }

  /* ---------- 이미지 AI용 2단계 프롬프트 ---------- */
  var BASE_EN = [
    "The character is an adult. Modest outfit exactly as described; no revealing clothing, no school uniforms.",
    "No text, letters, numbers, logos, watermarks or speech bubbles inside the image.",
    "Do not resemble any famous character, existing design or real person."
  ];
  var BASE_KO = [
    "인물은 성인. 의상은 적힌 그대로, 노출 없음, 교복 없음.",
    "그림 안에 글자·숫자·로고·워터마크·말풍선 없음.",
    "유명 캐릭터·기존 디자인·실존 인물을 닮지 않게."
  ];
  function prompts(o, lang) {
    o = norm(o); lang = lang === "ko" ? "ko" : "en";
    var a = accPct(o), ex = EXPR[o.expr] || EXPR.calm, lvI = (+o.lv || 2) - 1;
    var item = t(o.item), hasF = item && o.spot !== "none";
    if (lang === "en") {
      var one = t(o.oneEn) || t(o.one), per = t(o.personalityEn) || t(o.personality), marks = t(o.marksEn) || t(o.marks);
      item = t(o.itemEn) || item;
      var who = SUBJECT[o.subject].en + (one ? " — " + one : "") + (per ? " (personality: " + per + ")" : "");
      var shape = [
        "Character: " + who + ".",
        "Body: " + HEADS[o.heads].en + ", " + FRAME[o.frame].en + ".",
        "Outfit: " + OUTFIT[o.outfit].en + ".",
        hasF ? "Silhouette: exactly ONE dominant feature sticks out of the silhouette — a " + SHAPE[o.shape].en + " " + item + " " + SPOT[o.spot].en + "; every other accessory stays small and inside the body outline."
             : "Silhouette: one clear feature should stand out; every other accessory stays small and inside the body outline.",
        "Filled solid black, the outline alone must still show who the character is" + (hasF ? " (the " + item + ")" : "") + ".",
        "About " + o.orn + " small ornaments in total" + (hasF ? ", all within one hand's width of the " + item : "") + "; the rest of the outfit stays plain.",
        "Pose: standing, torso faces the viewer, turned no more than " + o.angle + " degrees, so the whole outfit stays readable; " + ARMS[o.arms].en + "."
      ];
      if (marks) shape.push("Identity marks (keep exactly): " + marks + ".");
      var s1 = ["[STEP 1 — outline only]", "Character design sheet: front view and back view side by side, full body, same height, plain white background.",
        "Flat single gray fill, no colors, no shading, clean line art with gray fill only."].concat(shape).concat(BASE_EN);
      var s2 = ["[STEP 2 — colors]", "Same design, same pose, same proportions as the outline. Now add flat colors only.",
        "Limit the palette to three color roles: base " + o.base.en + " about " + o.base.pct + "% (" + o.base.whereEn + "), secondary " + o.sec.en + " about " + o.sec.pct + "% (" + o.sec.whereEn + "), accent " + o.acc.en + " about " + a + "% (only " + o.acc.whereEn + ").",
        "Converted to grayscale, the base and the secondary color must stay clearly different in brightness.",
        "Expression: " + ex.en[lvI] + ".",
        "Style: " + STYLE[o.style].en + ". Plain white background."].concat(marks ? ["Identity marks (keep exactly): " + marks + "."] : []).concat(BASE_EN);
      return { step1: s1.join("\n"), step2: s2.join("\n") };
    }
    var whoK = (t(o.name) ? t(o.name) + ", " : "") + SUBJECT[o.subject].ko + (t(o.one) ? " — " + t(o.one) : "") + (t(o.personality) ? " (성격: " + t(o.personality) + ")" : "");
    var shapeK = [
      "캐릭터: " + whoK + ".",
      "체형: " + HEADS[o.heads].ko + ", " + FRAME[o.frame].ko + ".",
      "의상: " + OUTFIT[o.outfit].ko + ".",
      hasF ? "실루엣: 실루엣 밖으로 튀어나오는 것은 딱 하나 — " + SPOT[o.spot].ko + "의 " + SHAPE[o.shape].ko + " " + item + ". 다른 소품은 모두 작게, 몸 윤곽 안에."
           : "실루엣: 눈에 띄는 곳은 하나만. 다른 소품은 모두 작게, 몸 윤곽 안에.",
      "검게 칠해도 윤곽만으로 누구인지 알아볼 수 있게" + (hasF ? "(" + item + "가 보이게)" : "") + ".",
      "작은 장식은 모두 " + o.orn + "개 정도" + (hasF ? ", 전부 " + item + "에서 손 한 뼘 안에" : "") + ". 나머지 옷은 단순하게.",
      "자세: 서 있는 전신, 몸통은 정면에서 " + o.angle + "° 안쪽으로만 돌려 의상이 다 보이게, " + ARMS[o.arms].ko + "."
    ];
    if (t(o.marks)) shapeK.push("외형 고정값(그대로 유지): " + t(o.marks) + ".");
    var k1 = ["[1단계 — 아웃라인만]", "캐릭터 설정 시트: 앞모습과 뒷모습을 나란히, 전신, 같은 키, 흰 배경.",
      "색 없이 회색 한 가지로만 칠하고, 그림자 없이, 깔끔한 선만."].concat(shapeK).concat(BASE_KO);
    var k2 = ["[2단계 — 색]", "1단계와 같은 디자인·같은 자세·같은 비율. 이제 평평한 색만 넣어 줘.",
      "색은 세 가지 역할로만: 바탕 " + o.base.name + " 약 " + o.base.pct + "%(" + o.base.where + "), 보조 " + o.sec.name + " 약 " + o.sec.pct + "%(" + o.sec.where + "), 강조 " + o.acc.name + " 약 " + a + "%(" + o.acc.where + "에만).",
      "흑백으로 바꿔도 바탕과 보조의 밝기가 또렷하게 달라야 해.",
      "표정: " + ex.ko + " (" + LV[o.lv] + ").",
      "화풍: " + STYLE[o.style].ko + ". 흰 배경."].concat(t(o.marks) ? ["외형 고정값(그대로 유지): " + t(o.marks) + "."] : []).concat(BASE_KO);
    return { step1: k1.join("\n"), step2: k2.join("\n") };
  }

  /* ---------- 글 AI용: 그림 전에 설정표(아웃라인)부터 받기 ---------- */
  function sheetRequest(o) {
    o = norm(o);
    return [
      "그림을 만들기 전에, 아래 [주문서]로 캐릭터 설정표(아웃라인)부터 만들어 줘. 그림은 아직 그리지 마.",
      "- 표 항목: 실루엣(밖으로 튀는 곳 하나) · 두신과 체형 · 의상(겉옷·속옷·신발) · 3색 배치(부위별 %) · 자세(몸통 각도·팔) · 표정과 세기 · 외형 고정값 · 뒷모습에서 보이는 것",
      "- 주문서에 없는 것을 채울 때는 지어낸 것이 아니라 제안임을 [제안]이라고 표시해 줘.",
      "- 점검: 튀는 곳은 하나인가 / 장식은 5~9개이고 튀는 곳 곁에 있는가 / 색이 70·25·5에서 얼마나 벗어났는가 / 흑백에서 바탕과 보조가 갈리는가 / 몸통이 20° 안쪽인가 — 각 줄에 ○·△·×를 붙이고 10점 만점으로 매겨 줘(○2 △1 ×0).",
      "- 마지막에 이미지 생성 AI에게 줄 영어 프롬프트를 두 개 써 줘: 1단계(앞·뒤 2면도, 회색 한 가지, 그림자 없음)와 2단계(같은 디자인에 평평한 3색).",
      "- 기준: 인물은 성인, 노출 없음, 그림 안 글자·로고 없음, 유명 캐릭터·실존 인물을 닮지 않게.",
      "",
      "[주문서]"
    ].concat(outline(o).map(function (l) { return "- " + l; })).concat(["", "참고 가이드: " + GUIDE]).join("\n");
  }

  /* ---------- AI에게 주소로 건네기 (가이드를 읽을 수 있는 AI 에이전트용) ---------- */
  function guideMessage(o) {
    return [
      "아래 주소의 'ahnboat lab 캐릭터 프롬프트 가이드'를 읽고, 그 순서대로 내 캐릭터의 1단계(회색 아웃라인)·2단계(색) 프롬프트를 만들어 줘.",
      "주소를 열지 못했으면 먼저 '가이드 확인 불가'라고 말한 뒤, 아래 주문서만으로 만들어 줘.",
      "가이드: " + GUIDE, "", "[주문서]"
    ].concat(outline(o).map(function (l) { return "- " + l; })).join("\n");
  }

  /* ---------- 공유 링크: 주문서를 주소 뒤(#o=)에 담음 — 서버로 보내지 않음 ---------- */
  function b64e(s) {
    if (typeof btoa === "function") return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64d(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    if (typeof atob === "function") return decodeURIComponent(escape(atob(s)));
    return Buffer.from(s, "base64").toString("utf8");
  }
  var KEYS = ["name", "one", "oneEn", "personality", "personalityEn", "subject", "heads", "frame", "outfit", "rep", "item", "itemEn", "spot", "shape", "orn", "base", "sec", "acc", "angle", "arms", "expr", "lv", "style", "marks", "marksEn"];
  function encode(o) { o = norm(o); var p = {}; KEYS.forEach(function (k) { p[k] = o[k]; }); return b64e(JSON.stringify(p)); }
  function decode(s) { try { return norm(JSON.parse(b64d(String(s || "")))); } catch (e) { return null; } }
  function shareUrl(o) { return PAGE + "#o=" + encode(o); }

  var CharKit = { VERSION: VERSION, GUIDE: GUIDE, PAGE: PAGE, SUBJECT: SUBJECT, HEADS: HEADS, FRAME: FRAME, OUTFIT: OUTFIT, SPOT: SPOT, SHAPE: SHAPE,
    ARMS: ARMS, EXPR: EXPR, LV: LV, STYLE: STYLE, DEFAULT: DEFAULT, PRESETS: PRESETS, SIGN: SIGN,
    norm: norm, accPct: accPct, lum: lum, check: check, outline: outline, prompts: prompts, sheetRequest: sheetRequest, guideMessage: guideMessage,
    encode: encode, decode: decode, shareUrl: shareUrl };
  if (typeof module !== "undefined" && module.exports) module.exports = CharKit; else root.CharKit = CharKit;
})(typeof window !== "undefined" ? window : this);
