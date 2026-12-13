"""층·관점·통로 구조 만들기 (build_feeds.py 다음에 돈다)

지금 온톨로지는 모든 노드가 skos:Concept 한 등급이라, 분야(층)와 개념이 같은 자리에 있고
'어떤 시각으로 본 설명인가'(관점)도 없다.
(관계는 해설 한 편 안에서만 적으므로 층을 '직접' 잇는 관계는 구조상 생기지 않고,
층을 넘는 길은 여러 층에 함께 든 공유 개념을 거쳐서만 생긴다.)
이 스크립트는 원본을 고치지 않고, 그 위에 세 가지를 덧붙인다.

  ① 층    — 학술표준분류 중분류(lab:Field, skos:notation=코드)·토픽(lab:Topic)을 별도 노드로 세우고
             개념을 inField·inTopic으로 건다. 홈페이지 랙은 층이 아니라 참고 속성(lab:rack)이다.
             분야·도메인·토픽 이름과 같은 Concept 노드에는 rankHint와 skos:exactMatch를 붙인다.
  ② 관점  — 개념 하나를 어떤 시각으로 설명했는지(lab:Perspective)를 규칙으로 자동 태깅해
             '보기'(lab:View = 개념 × 관점 × 출처)로 남긴다. 규칙 id를 근거로 함께 적는다.
  ③ 통로  — 층과 층을 잇는 길: 여러 분야에 함께 든 공유 개념(확정),
             분야가 다른 같은 이름 노드(후보), 정의가 비슷한 분야 간 노드 쌍(후보).

만드는 파일
  ontology/_layers.jsonld   층·관점·보기·통로 (SKOS 기반 JSON-LD, 기계가 읽는 용도)
  feeds/layers.json         층별 온톨로지 보기(layers/) 화면용 압축 데이터

사용
  python3 scripts/build_layers.py               # snapshot/ + GitHub 원본(토픽 이름·분야 색)
  python3 scripts/build_layers.py --src DIR      # cover_status 로컬 사본 사용
"""
import argparse
import collections
import json
import math
import os
import re
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OWNER = "adminmrobo"
SRC_REPO = "ahnboat_lab_cover_status"
BASE = "https://adminmrobo.github.io/ahnboat_ontology_feed/"

# ---------------------------------------------------------------- 층 = 학술표준분류 중분류
# 층은 홈페이지 랙(편의상 만든 묶음)이 아니라 교육부·한국연구재단 학술표준분류(학술연구분야분류표)의
# 중분류로 정한다. 근거: 「학술표준분류 해설서」(한국연구재단, 2024-11).
# 개념은 지식 색인의 도메인 꼬리표로 중분류에 놓는다. 꼬리표가 없는 개념은 같은 해설 시리즈 → 관계 이웃 순으로
# 가장 많이 겹치는 중분류에 놓고 lab:floorInferred로 표시한다. 랙은 참고 속성(lab:rack)으로만 남긴다.
MAJORS = {"A": ("인문학", "#8a6d1f"), "B": ("사회과학", "#c76b00"), "C": ("자연과학", "#1f8a70"),
          "D": ("공학", "#2f5bd3"), "E": ("의약학", "#c23b3b"), "F": ("농수해양학", "#5b8a1f"),
          "G": ("예술체육학", "#b8457a"), "H": ("복합학", "#7a3fb8")}
# (코드, 이름, 영문) — 연구실 콘텐츠에 실제로 나오는 중분류만 둔다. 회계학은 해설서 목차에 B010000으로 찍혀 있으나
# 순서(경영학 B050000 다음)와 소분류 번호로 보아 B060000이다.
NRF_FLOORS = [
    ("A030000", "철학", "Philosophy"),
    ("B030000", "경제학", "Economics"),
    ("B050000", "경영학", "Business Management"),
    ("B060000", "회계학", "Accounting"),
    ("C020000", "수학", "Mathematics"),
    ("C030000", "통계학", "Statistics"),
    ("D130000", "컴퓨터학", "Computer Science"),
    ("G030000", "미술", "Art"),
    ("H070000", "뇌과학", "Brain Science"),
]
# 지식 색인 도메인 → 학술표준분류 중분류
DOMAIN_TO_NRF = {
    "ai": "D130000", "ml": "D130000", "dl": "D130000", "rl": "D130000", "genai": "D130000", "llm": "D130000",
    "data": "D130000", "crime": "D130000",          # 정보보호는 컴퓨터학 소분류
    "neuro": "H070000",
    "stats": "C030000",
    "math": "C020000", "geom": "C020000",
    "logic": "A030000",                              # 논리학은 철학 소분류
    "econ": "B030000",
    "fin": "B050000", "biz": "B050000",              # 재무관리·금융기관경영·보험학은 경영학 소분류
    "acct": "B060000",
    "art": "G030000",
}

# ---------------------------------------------------------------- 관점 정의
# 그림의 x·y축에 해당한다. 같은 층(분야) 안에서 같은 개념을 다른 방향으로 보는 시각.
PERSPECTIVES = [
    ("formula",   "수식·계산",   "Formula & computation",   "#2f5bd3", "식·기호·계산 절차로 설명"),
    ("mechanism", "기전·인과",   "Mechanism & causation",   "#7a3fb8", "왜·어떻게 그렇게 되는지, 원리와 인과로 설명"),
    ("measure",   "데이터·측정", "Data & measurement",      "#1f8a70", "지표·데이터·평가로 설명"),
    ("procedure", "절차·방법",   "Procedure & method",      "#c76b00", "단계·순서·쓰는 법으로 설명"),
    ("bio",       "생물·자연 대응", "Biological analogy",   "#b8457a", "뇌·생물·자연 현상에 빗대어 설명"),
    ("institution", "제도·경제", "Institutions & economics", "#8a6d1f", "법·제도·시장·비용·회계로 설명"),
    ("history",   "역사·맥락",   "History & context",       "#5b6474", "언제 누가 왜 내놓았는지, 맥락으로 설명"),
    ("practice",  "현장 응용",   "Practice & application",  "#c23b3b", "사례·현장·서비스로 설명"),
]
P_IDX = {p[0]: i for i, p in enumerate(PERSPECTIVES)}

# (관점, 규칙 id, 조건) — 조건은 개념 하나(c)를 받아 참/거짓
MATH_CH = re.compile(r"[=≈≤≥∑∫√∇θαβγσμλπ∂×÷²³ⁿ]|\b[a-zA-Z]\s*[=<>]|[a-zA-Z]\([a-zA-Z]")
YEAR = re.compile(r"(1[5-9]\d\d|20[0-2]\d)\s*년|\d+\s*세기")
def has(c, *words):
    t = c["ko"] + " " + c["definition"]
    return any(w in t for w in words)
def rels(c):
    return {r["rel"] for r in c.get("relations", [])}

RULES = [
    ("formula",   "F1:수식 기호",   lambda c: bool(MATH_CH.search(c["definition"]))),
    ("formula",   "F2:계산 낱말",   lambda c: has(c, "공식", "계산", "방정식", "미분", "적분", "행렬", "벡터", "확률분포")),
    ("formula",   "F3:종류",        lambda c: c["kind"] in ("Distribution", "Identity")),
    ("mechanism", "M1:종류",        lambda c: c["kind"] in ("Theory", "Assumption")),
    ("mechanism", "M2:관계",        lambda c: bool(rels(c) & {"explains", "causes", "governedBy", "derivedFrom", "assumes"})),
    ("mechanism", "M3:인과 낱말",   lambda c: has(c, "때문", "원리", "기제", "작동", "이유", "일으", "결과로", "메커니즘", "인과")),
    ("measure",   "D1:종류",        lambda c: c["kind"] in ("Metric", "Dataset", "Indicator")),
    ("measure",   "D2:관계",        lambda c: bool(rels(c) & {"evaluatedBy", "evaluatedOn", "measuredBy", "assesses"})),
    ("measure",   "D3:측정 낱말",   lambda c: has(c, "지표", "측정", "평가", "데이터", "표본", "통계량", "점수", "비율")),
    ("procedure", "P1:종류",        lambda c: c["kind"] in ("Method", "Framework")),
    ("procedure", "P2:절차 낱말",   lambda c: has(c, "단계", "순서", "절차", "걸음", "방법", "과정", "흐름")),
    ("bio",       "B1:종류",        lambda c: c["kind"] == "BioAnalogue"),
    ("bio",       "B2:관계",        lambda c: bool(rels(c) & {"bioAnalogueOf", "analogyOf"})),
    ("bio",       "B3:생물 낱말",   lambda c: has(c, "뉴런", "신경", "세포", "생물", "초파리", "버섯체", "시냅스", "진화")),
    ("institution", "I1:종류",      lambda c: c["kind"] in ("Standard", "Account")),
    ("institution", "I2:제도 낱말", lambda c: has(c, "법률", "법령", "법적", "규제", "제도", "회계", "시장", "가격", "비용", "금리", "세금", "정책")),
    ("history",   "H1:연도",        lambda c: bool(YEAR.search(c["definition"]))),
    ("history",   "H2:맥락 낱말",   lambda c: has(c, "역사", "처음 제안", "처음 내놓", "고안", "유래", "시대")),
    ("practice",  "A1:관계",        lambda c: bool(rels(c) & {"appliesIn", "usedIn", "solves", "demonstratedBy"})),
    ("practice",  "A2:현장 낱말",   lambda c: has(c, "사례", "현장", "서비스", "회사", "제품", "실무", "배포", "운영", "고객")),
]


def load_src(src, name):
    if src:
        p = os.path.join(src, "data", name)
        if not os.path.exists(p):
            return None
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    url = "https://raw.githubusercontent.com/%s/%s/main/data/%s" % (OWNER, SRC_REPO, name)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "ahnboat-ontology-feed"})
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:  # 토픽 이름·색이 없어도 층 구조는 만든다
        print("원본 %s 받기 실패(건너뜀): %s" % (name, e))
        return None


def norm_label(s):
    s = re.sub(r"\(.*?\)|（.*?）", "", s or "")
    return re.sub(r"[\s·\-_/]", "", s).lower()


JOSA = re.compile(r"(으로|에서|에게|까지|부터|처럼|보다|하고|이며|이고|이다|하는|하며|한다|된다|되는|은|는|이|가|을|를|의|에|로|와|과|도|만)$")
def toks(text):
    out = []
    for w in re.findall(r"[가-힣]{2,}|[A-Za-z][A-Za-z0-9\-]{2,}", text or ""):
        w = w.lower()
        w2 = JOSA.sub("", w) if re.match(r"[가-힣]", w) else w
        if len(w2) >= 2:
            out.append(w2)
    return out

STOP = set("그리고 하지만 또는 그래서 때문 경우 사용 위해 대한 통해 있는 없는 같은 다른 여러 모든 하나 두가지 것을 것이 수있 정도 기준 방법 값을 값이".split())


# ---------------------------------------------------------------- 층 안 배치
def pack_clusters(sizes, aspect=1.7):
    """덩어리(콘텐츠)마다 원을 겹치지 않게 나선을 따라 놓는다. 큰 것부터 가운데."""
    placed = []
    order = sorted(range(len(sizes)), key=lambda i: -sizes[i])
    pos = [None] * len(sizes)
    for i in order:
        r = 0.6 + math.sqrt(sizes[i]) * 0.55
        t = 0.0
        while True:
            x = math.cos(t) * t * 0.9 * aspect / 1.4
            y = math.sin(t) * t * 0.9 / 1.4
            if all(math.hypot(x - px, y - py) >= r + pr + 0.5 for px, py, pr in placed):
                break
            t += 0.08
        placed.append((x, y, r))
        pos[i] = (x, y, r)
    xs = [p[0] - p[2] for p in pos] + [p[0] + p[2] for p in pos]
    ys = [p[1] - p[2] for p in pos] + [p[1] + p[2] for p in pos]
    w = max(xs) - min(xs) or 1
    h = max(ys) - min(ys) or 1
    s = min(0.96 / w, 0.96 * 1 / h)
    ox = (1 - w * s) / 2 - min(xs) * s
    oy = (1 - h * s) / 2 - min(ys) * s
    return [(p[0] * s + ox, p[1] * s + oy, p[2] * s) for p in pos]


def sunflower(n, cx, cy, r):
    out = []
    ga = math.pi * (3 - math.sqrt(5))
    for k in range(n):
        rr = r * 0.92 * math.sqrt((k + 0.5) / max(n, 1))
        out.append((cx + rr * math.cos(k * ga), cy + rr * math.sin(k * ga)))
    return out


def main(src):
    C = [json.loads(l) for l in open(os.path.join(ROOT, "snapshot", "concepts.jsonl"), encoding="utf-8")]
    X = [json.loads(l) for l in open(os.path.join(ROOT, "snapshot", "contents.jsonl"), encoding="utf-8")]
    man = json.load(open(os.path.join(ROOT, "snapshot", "manifest.json"), encoding="utf-8"))
    onto = load_src(src, "ontology.json") or {}
    tax = load_src(src, "taxonomy_cache.json") or {}
    updated = man.get("updated", "")

    # ---------------- ① 층: 분야·도메인·토픽
    color = {f.get("cat"): f.get("color") for f in onto.get("fields", [])}
    racks = [f["name"] for f in man["fields"]]
    RK_IDX = {r: i for i, r in enumerate(racks)}
    fields = [dict(name=n, en=e, code=code, slug=code.lower(), major=MAJORS[code[0]][0], color=MAJORS[code[0]][1])
              for code, n, e in NRF_FLOORS]
    CODE_NAME = {f["code"]: f["name"] for f in fields}
    F_IDX = {f["name"]: i for i, f in enumerate(fields)}
    for c in C:
        c["racks"] = list(c["fields"])
        c["fields"] = sorted({CODE_NAME[DOMAIN_TO_NRF[d]] for d in c["domains"] if d in DOMAIN_TO_NRF}, key=lambda n: F_IDX[n])
        c["inferred"] = False
    byid0 = {c["id"]: c for c in C}
    def vote(cands):
        cnt = collections.Counter(cands)
        return [cnt.most_common(1)[0][0]] if cnt else []
    # 꼬리표 없는 개념: 같은 해설 시리즈의 다른 개념 → 관계 이웃 → 전체 다수
    cont_of = collections.defaultdict(list)
    for x in X:
        for cid in x.get("concepts", []):
            cont_of[cid].append(x)
    for c in C:
        if not c["fields"]:
            v = vote([f for x in cont_of[c["id"]] for o in x.get("concepts", []) if o in byid0 for f in byid0[o]["fields"]])
            if v:
                c["fields"], c["inferred"] = v, True
    nb = collections.defaultdict(list)
    for c in C:
        for r in c["relations"]:
            if r["target"] in byid0:
                nb[c["id"]].append(r["target"]); nb[r["target"]].append(c["id"])
    for _ in range(3):
        for c in C:
            if not c["fields"]:
                v = vote([f for n in nb[c["id"]] for f in byid0[n]["fields"]])
                if v:
                    c["fields"], c["inferred"] = v, True
    tmem = collections.defaultdict(list); dmem = collections.defaultdict(list)
    for c in C:
        if c["fields"]:
            for t in c["topics"]:
                tmem[t].extend(c["fields"])
            for dm in c["domains"]:
                dmem[dm].extend(c["fields"])
    for c in C:
        if not c["fields"]:
            v = vote([f for t in c["topics"] for f in tmem[t]]) or vote([f for dm in c["domains"] for f in dmem[dm]])
            if not v:
                v = vote([f for cc in C for f in cc["fields"]])
            c["fields"], c["inferred"] = v, True
    domains = {d["code"]: d for d in onto.get("domains", [])}
    topic_label = {}
    def walk(o):
        if isinstance(o, dict):
            if o.get("type") == "Topic" and str(o.get("id", "")).startswith("lab:topic/"):
                lab = o.get("label") or {}
                topic_label[o["id"]] = (lab.get("ko", ""), lab.get("en", ""))
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(tax)
    for d in onto.get("domains", []):
        for t in (d.get("top") or []) + (d.get("gaps") or []):
            topic_label.setdefault(t[0], (t[1], t[2]))

    by_id = {c["id"]: c for c in C}
    topic_members = collections.defaultdict(list)
    for c in C:
        for t in c["topics"]:
            topic_members[t].append(c["id"])
    topic_field = {}
    for t, mem in topic_members.items():
        cnt = collections.Counter(f for m in mem for f in by_id[m]["fields"])
        topic_field[t] = [f for f, _ in cnt.most_common(3)]

    # 분야·도메인·토픽 이름과 같은 Concept 노드 → 등급 힌트
    rank_names = {}
    for f in fields:
        rank_names.setdefault(norm_label(f["name"]), ("field", "lab:field/" + f["slug"]))
    for d in domains.values():
        rank_names.setdefault(norm_label(d.get("ko", "")), ("domain", "lab:domain/" + d["code"]))
    for t, (ko, en) in topic_label.items():
        if ko:
            rank_names.setdefault(norm_label(ko), ("topic", t))
    rank_hint = {}
    for c in C:
        k = norm_label(c["ko"])
        if k in rank_names:
            rank_hint[c["id"]] = rank_names[k]

    # ---------------- ② 관점
    views = collections.defaultdict(list)  # id -> [(persp, rule)]
    for c in C:
        for p, rid, fn in RULES:
            try:
                ok = fn(c)
            except Exception:
                ok = False
            if ok and all(v[0] != p for v in views[c["id"]]):
                views[c["id"]].append((p, rid))
    # 도메인으로 보강: 금융·경제·회계·경영 도메인 개념은 제도·경제 관점도 함께 연다
    for c in C:
        if set(c["domains"]) & {"fin", "econ", "acct", "biz"} and all(v[0] != "institution" for v in views[c["id"]]):
            if has(c, "시장", "기업", "은행", "투자", "소득", "자본", "거래"):
                views[c["id"]].append(("institution", "I3:도메인+낱말"))

    # ---------------- ③ 통로
    shared_pairs = collections.Counter()
    for c in C:
        fs = sorted(set(c["fields"]))
        for i in range(len(fs)):
            for j in range(i + 1, len(fs)):
                shared_pairs[(fs[i], fs[j])] += 1

    cand = {}  # (a,b) -> (type, score)
    lab_groups = collections.defaultdict(list)
    for c in C:
        k = norm_label(c["ko"])
        if len(k) >= 2:
            lab_groups[k].append(c["id"])
    for k, ids in lab_groups.items():
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                a, b = by_id[ids[i]], by_id[ids[j]]
                if not set(a["fields"]) & set(b["fields"]):
                    cand[tuple(sorted((a["id"], b["id"])))] = ("sameLabel", 1.0)

    # 정의 유사: 드문 낱말을 함께 쓰는 분야 간 노드 쌍
    T = {}
    df = collections.Counter()
    for c in C:
        tl = toks(c["ko"]) * 2 + toks(c["definition"])
        tl = [t for t in tl if t not in STOP]
        T[c["id"]] = collections.Counter(tl)
        df.update(set(tl))
    N = len(C)
    idf = {t: math.log(N / d) for t, d in df.items()}
    norm = {i: math.sqrt(sum((idf[t] * n) ** 2 for t, n in cnt.items())) or 1 for i, cnt in T.items()}
    post = collections.defaultdict(list)
    for i, cnt in T.items():
        for t in cnt:
            if 2 <= df[t] <= 40:
                post[t].append(i)
    acc = collections.Counter()
    for t, ids in post.items():
        w = idf[t] ** 2
        for x in range(len(ids)):
            for y in range(x + 1, len(ids)):
                a, b = ids[x], ids[y]
                if set(by_id[a]["fields"]) & set(by_id[b]["fields"]):
                    continue
                acc[(a, b) if a < b else (b, a)] += w * T[a][t] * T[b][t]
    best = collections.defaultdict(list)
    for (a, b), s in acc.items():
        sc = s / (norm[a] * norm[b])
        if sc >= 0.30:
            best[a].append((sc, b))
            best[b].append((sc, a))
    for a, lst in best.items():
        for sc, b in sorted(lst, reverse=True)[:3]:
            k = tuple(sorted((a, b)))
            if k not in cand:
                cand[k] = ("similarDef", round(sc, 3))

    # ---------------- JSON-LD
    graph = []
    for f in fields:
        graph.append({"@id": "lab:field/" + f["slug"], "@type": ["skos:ConceptScheme", "lab:Field"],
                      "skos:notation": f["code"], "lab:major": f["major"],
                      "skos:prefLabel": [{"@value": f["name"], "@language": "ko"}, {"@value": f["en"], "@language": "en"}],
                      "lab:color": f["color"], "dct:source": "교육부·한국연구재단 학술표준분류 중분류"})
    for d in domains.values():
        g = {"@id": "lab:domain/" + d["code"], "@type": ["skos:Concept", "lab:Domain"],
             "skos:prefLabel": [{"@value": d.get("ko", ""), "@language": "ko"}, {"@value": d.get("en", ""), "@language": "en"}]}
        if d.get("parent"):
            g["skos:broader"] = {"@id": "lab:domain/" + d["parent"]}
        graph.append(g)
    for t, mem in sorted(topic_members.items()):
        ko, en = topic_label.get(t, ("", ""))
        g = {"@id": t, "@type": ["skos:Concept", "lab:Topic"], "lab:members": len(mem),
             "lab:inField": [{"@id": "lab:field/" + fields[F_IDX[f]]["slug"]} for f in topic_field[t] if f in F_IDX]}
        labels = [{"@value": ko or t.split("/")[-1], "@language": "ko"}]
        if en:
            labels.append({"@value": en, "@language": "en"})
        g["skos:prefLabel"] = labels
        graph.append(g)
    for p in PERSPECTIVES:
        graph.append({"@id": "lab:perspective/" + p[0], "@type": ["skos:Concept", "lab:Perspective"],
                      "skos:prefLabel": [{"@value": p[1], "@language": "ko"}, {"@value": p[2], "@language": "en"}],
                      "skos:definition": {"@value": p[4], "@language": "ko"}})
    for c in C:
        g = {"@id": c["id"],
             "lab:inField": [{"@id": "lab:field/" + fields[F_IDX[f]]["slug"]} for f in c["fields"] if f in F_IDX]}
        if c["topics"]:
            g["lab:inTopic"] = [{"@id": t} for t in c["topics"]]
        if c["id"] in rank_hint:
            kind, target = rank_hint[c["id"]]
            g["lab:rankHint"] = kind
            g["skos:exactMatch"] = {"@id": target}
        if len(c["fields"]) > 1:
            g["lab:junction"] = True
        if c["racks"]:
            g["lab:rack"] = c["racks"]
        if c["inferred"]:
            g["lab:floorInferred"] = True
        graph.append(g)
        for p, rid in views.get(c["id"], []):
            graph.append({"@id": "lab:view/%s/%s" % (re.sub(r"^lab:|[^0-9A-Za-z가-힣_\-]+", lambda m: "" if m.group(0) == "lab:" else "-", c["id"]), p), "@type": "lab:View",
                          "lab:concept": {"@id": c["id"]}, "lab:perspective": {"@id": "lab:perspective/" + p},
                          "lab:source": c.get("source_url", ""), "lab:evidence": rid, "lab:status": "auto"})
    for (a, b), (typ, sc) in sorted(cand.items()):
        graph.append({"@type": "lab:Passage", "lab:from": {"@id": a}, "lab:to": {"@id": b},
                      "lab:kind": typ, "lab:score": sc, "lab:status": "candidate", "lab:crossField": True})
    for (fa, fb), n in sorted(shared_pairs.items()):
        graph.append({"@type": "lab:Passage", "lab:from": {"@id": "lab:field/" + fields[F_IDX[fa]]["slug"]},
                      "lab:to": {"@id": "lab:field/" + fields[F_IDX[fb]]["slug"]},
                      "lab:kind": "sharedConcepts", "lab:count": n, "lab:status": "confirmed", "lab:crossField": True})
    doc = {"@context": {"skos": "http://www.w3.org/2004/02/skos/core#", "lab": BASE + "ns#",
                        "dct": "http://purl.org/dc/terms/"},
           "@id": BASE + "ontology/_layers.jsonld",
           "dct:title": "ahnboat lab 온톨로지 — 층·관점·통로",
           "dct:description": "층(분야·토픽 노드), 관점(자동 태깅한 보기), 층 사이 통로(공유 개념·후보). 원본 개념 노드는 ontology/<분야>.jsonld에 있다.",
           "dct:modified": updated, "dct:license": "https://creativecommons.org/licenses/by-nc/4.0/",
           "dct:creator": "안상선 (Ahn Sangsun)", "@graph": graph}
    with open(os.path.join(ROOT, "ontology", "_layers.jsonld"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=0)
        f.write("\n")

    # ---------------- 화면용 데이터
    kinds = sorted({c["kind"] for c in C})
    K_IDX = {k: i for i, k in enumerate(kinds)}
    relnames = sorted({r["rel"] for c in C for r in c["relations"]})
    R_IDX = {r: i for i, r in enumerate(relnames)}
    rel_ko = {}
    for c in C:
        for r in c["relations"]:
            rel_ko.setdefault(r["rel"], r.get("rel_ko") or r["rel"])
    topics = sorted(topic_members)
    TP_IDX = {t: i for i, t in enumerate(topics)}
    bases = []
    B_IDX = {}
    N_IDX = {c["id"]: i for i, c in enumerate(C)}
    nodes = []
    for c in C:
        u = c.get("source_url", "")
        b, _, tail = u.rpartition("/")
        if b not in B_IDX:
            B_IDX[b] = len(bases)
            bases.append(b)
        mask = 0
        for p, _ in views.get(c["id"], []):
            mask |= 1 << P_IDX[p]
        d = c["definition"]
        if len(d) > 110:
            d = d[:108] + "…"
        nodes.append([c["ko"], K_IDX[c["kind"]], d, [F_IDX[f] for f in c["fields"] if f in F_IDX], mask,
                      [TP_IDX[t] for t in c["topics"]], B_IDX[b], tail,
                      {"field": 1, "domain": 2, "topic": 3}.get(rank_hint.get(c["id"], ("",))[0], 0),
                      [RK_IDX[f] for f in c["racks"] if f in RK_IDX], 1 if c["inferred"] else 0])
    edges = [[N_IDX[c["id"]], N_IDX[r["target"]], R_IDX[r["rel"]]] for c in C for r in c["relations"] if r["target"] in N_IDX]

    # 층마다 콘텐츠(해설 시리즈) 덩어리로 배치
    floors = []
    for fi, f in enumerate(fields):
        groups = collections.OrderedDict()
        member = [i for i, c in enumerate(C) if f["name"] in c["fields"]]
        mset = set(member)
        taken = set()
        for x in X:
            ids = [N_IDX[i] for i in x.get("concepts", []) if i in N_IDX and N_IDX[i] in mset and N_IDX[i] not in taken]
            if ids:
                title = re.split(r"\s[—·]\s", x["title"])[0]
                groups.setdefault(title, []).extend(ids)
                taken.update(ids)
        for x in X:  # 다른 분야 콘텐츠에서 온 공유 개념
            ids = [N_IDX[i] for i in x.get("concepts", []) if i in N_IDX and N_IDX[i] in mset and N_IDX[i] not in taken]
            if ids:
                groups.setdefault("다른 층에서 온 개념", []).extend(ids)
                taken.update(ids)
        rest = [i for i in member if i not in taken]
        if rest:
            groups.setdefault("기타", []).extend(rest)
        titles = list(groups)
        sizes = [len(groups[t]) for t in titles]
        circ = pack_clusters(sizes) if sizes else []
        pts = []
        cl = []
        for gi, t in enumerate(titles):
            cx, cy, r = circ[gi]
            cl.append([t, round(cx, 4), round(cy, 4), round(r, 4), len(groups[t])])
            for i, (px, py) in zip(groups[t], sunflower(len(groups[t]), cx, cy, r)):
                pts.append([i, round(px, 4), round(py, 4), gi])
        floors.append({"clusters": cl, "pts": pts})

    cand_list = [[N_IDX[a], N_IDX[b], 0 if t == "sameLabel" else 1, s] for (a, b), (t, s) in sorted(cand.items())]
    junction = sum(1 for c in C if len(c["fields"]) > 1)
    tagged = sum(1 for c in C if views.get(c["id"]))
    pcount = collections.Counter(p for v in views.values() for p, _ in v)
    out = {
        "updated": updated, "schema": "layers-1.0",
        "fields": fields, "racks": racks,
        "classification": {"name": "학술표준분류(학술연구분야분류표) 중분류", "by": "교육부·한국연구재단",
                           "source": "학술표준분류 해설서 (한국연구재단, 2024-11)"},
        "persp": [dict(id=p[0], ko=p[1], en=p[2], color=p[3], desc=p[4], n=pcount.get(p[0], 0)) for p in PERSPECTIVES],
        "kinds": kinds, "rels": [[r, rel_ko[r]] for r in relnames],
        "topics": [[t, topic_label.get(t, ("", ""))[0] or t.split("/")[-1]] for t in topics],
        "bases": bases, "nodes": nodes, "edges": edges, "floors": floors,
        "shared": [[F_IDX[a], F_IDX[b], n] for (a, b), n in sorted(shared_pairs.items())],
        "cand": cand_list,
        "stats": {"concepts": len(C), "relations": len(edges), "junction": junction,
                  # 관계는 해설 한 편의 #kg 안에서만 적으므로 두 끝점은 늘 그 해설의 층을 함께 가진다.
                  # 그래서 '층을 직접 잇는 관계'(끝점이 겹치는 층이 없음)는 구조상 0이고,
                  # 실제로 층을 넘는 길은 끝점의 층 구성이 다른 관계(공유 개념을 거치는 관계)로 센다.
                  "crossRelations": sum(1 for a, b, _ in edges if not set(nodes[a][3]) & set(nodes[b][3])),
                  "crossing": sum(1 for a, b, _ in edges if set(nodes[a][3]) != set(nodes[b][3])),
                  "pairsLinked": len({tuple(sorted((fa, fb))) for a, b, _ in edges for fa in nodes[a][3] for fb in nodes[b][3] if fa != fb}),
                  "pairsTotal": len(fields) * (len(fields) - 1) // 2,
                  "tagged": tagged, "rankHint": len(rank_hint),
                  "sameLabel": sum(1 for v in cand.values() if v[0] == "sameLabel"),
                  "similarDef": sum(1 for v in cand.values() if v[0] == "similarDef"),
                  "topics": len(topics), "inferred": sum(1 for c in C if c["inferred"]),
                  "untaggedDomain": sum(1 for c in C if not c["domains"])},
    }
    with open(os.path.join(ROOT, "feeds", "layers.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    s = out["stats"]
    print("층 %d · 개념 %d · 관점 태깅 %d (%.0f%%) · 공유 개념 %d · 같은 이름 후보 %d · 정의 유사 후보 %d · 등급 힌트 %d"
          % (len(fields), s["concepts"], s["tagged"], 100 * s["tagged"] / max(1, s["concepts"]), s["junction"],
             s["sameLabel"], s["similarDef"], s["rankHint"]))
    print("관점별:", ", ".join("%s %d" % (p[1], pcount.get(p[0], 0)) for p in PERSPECTIVES))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", help="cover_status 저장소 로컬 사본 경로")
    main(ap.parse_args().src)
