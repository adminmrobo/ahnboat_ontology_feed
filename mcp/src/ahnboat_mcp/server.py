"""ahnboat lab 로컬 MCP 서버.

사용자 PC에서 돌며, GitHub Pages의 정적 스냅샷(개념·관계·콘텐츠)을 읽어 로컬 LLM에 도구로 건넨다.
서버 쪽에서는 계산하지 않는다 — 찾기와 지시문 조립만 하고, 판단은 LLM이 한다.
"""
import threading

from . import __version__
from .data import load
from .search import Index, toks

try:  # mcp 2.x
    from mcp.server.mcpserver import MCPServer as _Server
except ImportError:  # mcp 1.x
    from mcp.server.fastmcp import FastMCP as _Server

INSTRUCTIONS = (
    "ahnboat.xyz(안상선, ahnboat lab) 해설 콘텐츠의 개념 지도입니다. 개념·정의·관계와 출처 URL을 돌려줍니다. "
    "근거로 쓸 때는 개념 이름과 출처 URL을 함께 적고, 여기서 찾지 못한 내용은 [일반 지식]으로 구분하세요. "
    "출처 URL을 지어내지 말고, 답에 쓴 링크는 check_links로 확인할 수 있습니다. 라이선스 CC BY-NC 4.0."
)

try:
    mcp = _Server("ahnboat-lab", instructions=INSTRUCTIONS, version=__version__)
except TypeError:  # mcp 1.x FastMCP에는 version 인자가 없다
    mcp = _Server("ahnboat-lab", instructions=INSTRUCTIONS)
_idx = None
_lock = threading.Lock()


def idx():
    global _idx
    with _lock:
        if _idx is None:
            _idx = Index(*load())
        return _idx


def _line(c, extra=""):
    en = " / " + c["en"] if c.get("en") else ""
    return "- %s%s (%s) — %s %s%s" % (c["ko"], en, c.get("kind_ko", ""), c.get("definition") or "정의 없음",
                                       c.get("source_url", ""), extra)


def _fields_ok(fields):
    if not fields:
        return []
    known = idx().fields
    return [f for f in fields if f in known]


@mcp.tool()
def list_fields() -> str:
    """ahnboat lab의 분야 목록과 분야별 개념 수, 스냅샷 기준일을 돌려준다. 다른 도구의 fields 인자에 이 이름을 쓴다."""
    m = idx().manifest
    rows = ["기준일 %s · 개념 %d개 · 콘텐츠 %d개 · 스키마 %s" % (
        m.get("updated"), m["files"]["concepts"]["records"], m["files"]["contents"]["records"], m.get("schema_version"))]
    for f in m.get("fields", []):
        rows.append("- %s (%s): 개념 %s개" % (f["name"], f.get("en", ""), f.get("concepts")))
    rows.append("출처 표기: %s · %s" % (m.get("attribution"), m.get("license")))
    return "\n".join(rows)


@mcp.tool()
def search_concepts(query: str, fields: list[str] | None = None, limit: int = 10) -> str:
    """낱말이나 짧은 문장으로 개념을 찾는다. 개념 id·이름·유형·정의·출처 URL을 돌려준다.
    fields: 분야 이름 목록(list_fields 참고). 비우면 모든 분야. limit: 최대 개수(1~30)."""
    limit = max(1, min(int(limit or 10), 30))
    hits, tk = idx().find(query, _fields_ok(fields))
    hits = [h for h in hits if h["kind"] != "related"][:limit]
    if not hits:
        return "'%s'에 맞는 개념을 찾지 못했습니다 (찾은 낱말: %s). 다른 낱말이나 영문 이름으로 다시 찾아보세요." % (query, ", ".join(tk) or "없음")
    out = ["찾은 개념 %d개 (낱말: %s)" % (len(hits), ", ".join(tk))]
    for h in hits:
        c = h["c"]
        out.append(_line(c, "  [id: %s%s]" % (c["id"], " · 다른 분야" if h["kind"] == "other_field" else "")))
    return "\n".join(out)


@mcp.tool()
def get_concept(concept_id: str) -> str:
    """개념 하나의 전체 정보: 정의, 분야, 출처 URL들, 나가는 관계와 들어오는 관계(먼저 알아야 함·일부·관련 등), 실린 해설 시리즈.
    concept_id는 search_concepts가 돌려준 id (예: lab:concept/limit-idea). 한국어 이름을 넣어도 정확히 같은 이름이면 찾는다."""
    ix = idx()
    c = ix.by_id.get(concept_id)
    if c is None:
        same = [x for x in ix.concepts if x["ko"] == concept_id or (x.get("en") or "").lower() == concept_id.lower()]
        if not same:
            return "id '%s'인 개념이 없습니다. search_concepts로 먼저 찾아 주세요." % concept_id
        c = same[0]
    out = ["%s%s [%s]" % (c["ko"], " / " + c["en"] if c.get("en") else "", c["id"]),
           "유형: %s · 분야: %s" % (c.get("kind_ko"), ", ".join(c.get("fields", [])) or "-"),
           "정의: %s" % (c.get("definition") or "정의 없음"), "출처:"]
    out += ["- " + u for u in c.get("sources", [])]
    if c.get("relations"):
        out.append("나가는 관계 (이 개념 → 대상):")
        for r in c["relations"]:
            t = ix.by_id.get(r["target"], {})
            out.append("- %s → %s : %s [%s]" % (c["ko"], t.get("ko", r["target"]), r["rel_ko"], r["target"]))
    if ix.incoming.get(c["id"]):
        out.append("들어오는 관계 (대상 → 이 개념):")
        for sid, _rel, rel_ko in ix.incoming[c["id"]][:20]:
            s = ix.by_id.get(sid, {})
            out.append("- %s → %s : %s [%s]" % (s.get("ko", sid), c["ko"], rel_ko, sid))
    ts = ix.content_of.get(c["id"], [])
    if ts:
        out.append("실린 해설 시리즈:")
        out += ["- %s (%s) %s" % (t["title"], t["field"], t["site"]) for t in ts[:5]]
    out.append("출처 표기: %s · %s" % (c.get("attribution"), c.get("license")))
    return "\n".join(out)


@mcp.tool()
def find_contents(query: str = "", field: str = "", limit: int = 10) -> str:
    """해설 시리즈(콘텐츠)를 제목 낱말이나 분야로 찾는다. 제목·분야·사이트 주소·페이지 목록을 돌려준다."""
    limit = max(1, min(int(limit or 10), 30))
    tk = toks(query) if query else []
    rows = []
    for t in idx().contents:
        if field and t["field"] != field:
            continue
        sc = sum(1 for w in tk if w in t["title"]) if tk else 1
        if sc:
            rows.append((sc, t))
    rows.sort(key=lambda x: (-x[0], x[1]["title"]))
    if not rows:
        return "맞는 해설 시리즈가 없습니다."
    out = []
    for _sc, t in rows[:limit]:
        out.append("■ %s — %s · 개념 %d개\n  사이트: %s" % (t["title"], t["field"], len(t.get("concepts", [])), t["site"]))
        for p in t.get("pages", [])[:6]:
            out.append("  - %s %s" % (p["title"], p["url"]))
        if len(t.get("pages", [])) > 6:
            out.append("  - … 외 %d쪽" % (len(t["pages"]) - 6))
    return "\n".join(out)


@mcp.tool()
def verify_idea(idea: str, fields: list[str] | None = None, suggest_new: bool = True) -> str:
    """내 아이디어를 ahnboat lab 개념 지도에 비춰 검증하기 위한 근거와 지시를 돌려준다(웹 '아이디어 검증하기' v1.5와 같은 개념 찾기).
    결과에는 관련 개념(직접 찾은 것·관계로 이어진 것·다른 분야)과 출처 URL, 그리고 답하는 방법이 들어 있다. 그 지시대로 사용자에게 답한다.
    fields: 분야 이름 목록(비우면 모든 분야). suggest_new: 개념 지도에 없는 개념 제안까지 요청할지."""
    sel = _fields_ok(fields)
    hits, tk = idx().find(idea, sel)
    direct = [h for h in hits if h["kind"] == "direct"]
    rel = [h for h in hits if h["kind"] == "related" and h["sc"] >= 4]
    other = [h for h in hits if h["kind"] == "other_field"]
    matched = set()
    for h in direct + other:
        for w in tk:
            if w in h["c"]["ko"]:
                matched.add(w)
    out = ["[근거: ahnboat lab 개념 지도] 기준일 %s · 범위: %s" % (idx().manifest.get("updated"), ", ".join(sel) or "모든 분야"), ""]
    out.append("[직접 찾은 개념]")
    out += [_line(h["c"]) for h in direct] or ["- (없음)"]
    if rel:
        out += ["", "[관계로 이어진 개념] — 아이디어에 쓰지 않은 낱말이지만 위 개념과 이어진 것"]
        out += [_line(h["c"], "  (경로: %s)" % "; ".join(h["via"])) for h in rel]
    if other:
        out += ["", "[고르지 않은 분야에서 찾은 개념]"]
        out += [_line(h["c"], "  (%s)" % ", ".join(h["c"].get("fields", []))) for h in other]
    miss = [w for w in tk if w not in matched]
    if miss:
        out += ["", "[개념 지도에서 이름으로 찾지 못한 낱말] " + ", ".join(miss)]
    out += ["", "[사용자의 아이디어]", idea, "",
            "[요청] 위 근거만으로 사용자의 아이디어를 검증해 답한다.",
            "1. 아이디어와 관련된 개념을 위 목록에서 골라, 개념 이름과 출처 링크를 함께 적는다.",
            "2. 닮은 점과 다른 점을 나눠 정리한다.",
            "3. 아이디어가 성립하지 않을 수 있는 반례나 한계를 든다.",
            "4. 아이디어를 확인할 방법(데이터·실험·수식)을 제안한다.",
            "5. 더 읽어 볼 ahnboat lab 페이지를 고른다(위 출처 URL 중에서)."]
    if suggest_new:
        out.append("6. 개념 지도에는 없지만 이 아이디어에 필요한 개념을 '온톨로지에 추가할 개념 제안'으로 따로 적는다.")
    out += ["", "[규칙]",
            "- 위 목록에서 가져온 내용에는 [피드], 너의 일반 지식에는 [일반 지식]이라고 표시한다.",
            "- 목록에 없는 것은 찾지 못했다고 말한다. 출처 링크를 지어내지 않는다 — 위에 나온 URL만 쓴다.",
            "- 더 알아야 할 개념이 있으면 get_concept이나 search_concepts로 더 찾아본 뒤 답한다.",
            "- 답을 마치기 전에 답에 쓴 링크를 check_links로 확인할 수 있다.",
            "", "— 만든 도구: ahnboat-mcp %s (아이디어 검증 v1.5 호환) · 출처 %s · %s" % (
                __version__, idx().manifest.get("attribution"), idx().manifest.get("license"))]
    return "\n".join(out)


@mcp.tool()
def check_links(text: str) -> str:
    """답에 쓴 ahnboat lab 링크(adminmrobo.github.io)가 실제로 있는지 스냅샷과 대조한다. 지어낸 링크를 걸러 낼 때 쓴다."""
    rows = idx().check_links(text)
    if not rows:
        return "글에 ahnboat lab 링크(adminmrobo.github.io)가 없습니다."
    cnt = {}
    for _u, st, _n in rows:
        cnt[st] = cnt.get(st, 0) + 1
    out = ["링크 %d개: %s" % (len(rows), " · ".join("%s %d" % kv for kv in cnt.items()))]
    out += ["- [%s] %s — %s" % (st, u, note) for u, st, note in rows]
    return "\n".join(out)


def main():
    import argparse
    ap = argparse.ArgumentParser(prog="ahnboat-mcp", description="ahnboat lab 로컬 MCP 서버 (stdio)")
    ap.add_argument("--version", action="version", version="ahnboat-mcp " + __version__)
    ap.add_argument("--warm", action="store_true", help="스냅샷만 내려받고 끝낸다 (처음 설치 확인용)")
    a = ap.parse_args()
    if a.warm:
        m = idx().manifest
        print("스냅샷 준비 완료: 기준일 %s · 개념 %d개" % (m.get("updated"), len(idx().concepts)))
        return
    mcp.run()


if __name__ == "__main__":
    main()
