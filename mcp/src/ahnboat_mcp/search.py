"""개념 찾기. 연구실 도구함 assets/labkit.js의 toks()·findConcepts()·checkLinks()를 그대로 옮겼다.
웹 '아이디어 검증하기'와 같은 아이디어 글을 넣으면 같은 개념이 나오도록 점수 규칙을 바꾸지 않는다.
(labkit.js를 고치면 이 파일도 함께 고친다.)"""
import collections
import re

STOP = set(("그렇다면 그러면 무엇 무엇이 것 것은 같다 같은 같은데 있을까 있다 있는 하는 한다 된다 되는 방식 방식으로 정도 많이 매우 "
            "구조가 추정할 수 다르고 다른 처럼 이런 그런 어떤 통해 대한 위한 관련 생각 아이디어 이것 그것 우리 내가 나는 경우 때문 때문에 "
            "하면 해서 보면 봐야 싶다 확인 검증 가능 가능한 가능할까 정말 아주 조금 거의 모든 각각 서로 사이 기존 전통적 일정 예산 목표 방법 "
            "배경 기대 효과 결과 내용 계획 운영 시범 단계 기간 감소 증가 개선 활용 필요 현황 문제 하루 종일 정도의 이번 다음 제안 제안서 과제 "
            "단위 자료 기록").split())
SPLIT = re.compile(r"[^0-9A-Za-z가-힣]+")
HANGUL = re.compile(r"^[가-힣]+$")
JOSA = re.compile(r"(으로|에서|에게|까지|부터|처럼|보다|이며|이고|이란|라는|하는|으로서|와의|과의|은|는|이|가|을|를|의|와|과|로|에|도|만)$")
SCENE = re.compile(r"주판봇|초파리|대결에서|이 페이지의 예시|예시 단위")
PRI = {"관련": 0, "먼저 알아야 함": 1, "상위 개념": 2, "대비": 2}
URL_RE = re.compile(r"https?://adminmrobo\.github\.io/[^\s)\]>\"'`,]+")


def toks(t):
    out = []
    for w in SPLIT.split(t):
        if not w:
            continue
        if HANGUL.match(w) and len(w) > 2:
            w = JOSA.sub("", w)
        if len(w) < 2 or w in STOP or w[0].isdigit():
            continue
        if w not in out:
            out.append(w)
    return out


class Index:
    def __init__(self, manifest, concepts, contents):
        self.manifest = manifest
        self.concepts = concepts
        self.contents = contents
        self.by_id = {c["id"]: c for c in concepts}
        self.fields = [f["name"] for f in manifest.get("fields", [])]
        # 관계는 양방향 이웃으로 (search.json과 같게, 개념 하나에 12개까지)
        self.nb = collections.defaultdict(list)
        self.incoming = collections.defaultdict(list)
        for c in concepts:
            for r in c.get("relations", []):
                if r["target"] in self.by_id:
                    self.incoming[r["target"]].append((c["id"], r["rel"], r["rel_ko"]))
                    if "neighbors" not in c:   # 스키마 1.0 첫 판에는 neighbors가 없을 수 있다
                        self.nb[c["id"]].append((r["target"], r["rel_ko"]))
                        self.nb[r["target"]].append((c["id"], r["rel_ko"]))
            if "neighbors" in c:
                self.nb[c["id"]] = [tuple(x) for x in c["neighbors"]]
        self.by_url = collections.defaultdict(list)
        self.anchors = collections.defaultdict(set)
        for c in concepts:
            for u in c.get("sources", []):
                page, _, a = u.partition("#")
                self.anchors[page].add("#" + a if a else "")
            if c.get("source_url"):
                self.by_url[c["source_url"]].append(c["ko"])
        for t in contents:
            for p in t.get("pages", []):
                self.anchors[p["url"]].add("")
        self.content_of = collections.defaultdict(list)
        for t in contents:
            for cid in t.get("concepts", []):
                self.content_of[cid].append(t)

    # ---- findConcepts ----
    def find(self, idea, fields=None):
        sel = set(fields or [])
        tk, low = toks(idea), idea.lower()
        W = {}
        for t in tk:
            df = sum(1 for c in self.concepts if t in c["ko"])
            W[t] = 0 if df == 0 else 5 if df <= 3 else 4 if df <= 12 else 2 if df <= 40 else 1
        res, seen = [], set()
        for c in self.concepts:
            ko, en, d = c["ko"], (c.get("en") or "").lower(), c.get("definition") or ""
            sc, dhit = 0, 0
            if len(ko) >= 2 and ko in idea:
                sc += 7 if len(ko) >= 3 else 5
            if len(en) >= 4 and en in low:
                sc += 4
            for t in tk:
                if t in ko:
                    sc += W[t] + (2 if ko == t else 0)
                elif re.match(r"[a-z]", t, re.I) and t.lower() in en:
                    sc += 2
                if dhit < 2 and t in d and W.get(t, 0) >= 2:
                    sc += 1
                    dhit += 1
            if not d or d == ko:
                sc -= 2
            if SCENE.search(d):
                sc -= 4
            if sc < 4:
                continue
            key = ko + "|" + c.get("source_url", "")
            if key in seen:
                continue
            seen.add(key)
            mine = any(f in sel for f in c.get("fields", []))
            res.append({"c": c, "sc": sc + (1 if mine else 0), "mine": mine})
        res.sort(key=lambda r: (-r["sc"], len(r["c"]["ko"])))
        any_sel = bool(sel)
        direct = [r for r in res if r["mine"] or not any_sel][:12]
        other = [r for r in res if not r["mine"]][:6] if any_sel else []
        have = {r["c"]["ko"] + "|" + r["c"].get("source_url", "") for r in direct + other}
        nbs = {}
        for rank, r in enumerate(direct[:8]):
            taken = 0
            for tid, rel in sorted(self.nb.get(r["c"]["id"], [])[:12], key=lambda e: PRI.get(e[1], 3)):
                if taken >= 2:
                    break
                c = self.by_id.get(tid)
                if not c or not c.get("definition"):
                    continue
                k = c["ko"] + "|" + c.get("source_url", "")
                if k in have:
                    continue
                if any_sel and not any(f in sel for f in c.get("fields", [])):
                    continue
                if k not in nbs:
                    taken += 1
                    nbs[k] = {"c": c, "sc": 0, "mine": True, "rel": True, "via": [], "pri": 9, "rank": rank}
                x = nbs[k]
                x["sc"] += 2
                x["pri"] = min(x["pri"], PRI.get(rel, 3))
                if len(x["via"]) < 2:
                    x["via"].append("%s → %s" % (r["c"]["ko"], rel))
        rel = sorted(nbs.values(), key=lambda x: (-x["sc"], x["pri"], x["rank"]))[:8]
        for r in direct + other:
            r["kind"] = "direct" if r["mine"] or not any_sel else "other_field"
        for r in rel:
            r["kind"] = "related"
        return direct + rel + other, tk

    # ---- checkLinks ----
    def check_links(self, text):
        out, seen = [], set()
        for m in URL_RE.finditer(text):
            u = re.sub(r"[.;:!?]+$", "", m.group(0))
            clean = re.sub(r"\?[^#]*", "", u)
            if clean in seen:
                continue
            seen.add(clean)
            page, _, a = clean.partition("#")
            anc = "#" + a if a else ""
            if clean in self.by_url:
                out.append((clean, "있음", ", ".join(self.by_url[clean][:4])))
            elif page in self.anchors and anc in self.anchors[page]:
                out.append((clean, "있음", "그 위치에 개념이 걸려 있음" if anc else "연구실 페이지"))
            elif page in self.anchors:
                out.append((clean, "페이지만 있음", "페이지는 있으나 %s 위치에 걸린 개념은 없음" % anc))
            else:
                out.append((clean, "없음", "스냅샷에 없는 주소 — 지어낸 링크일 수 있음"))
        return out
