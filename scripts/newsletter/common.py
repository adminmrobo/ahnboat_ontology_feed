"""새 콘텐츠 알림 공통 — 원본(ahnboat_lab_cover_status) 카탈로그 읽기, 분야 표 만들기.

구독 분야는 홈페이지 카탈로그의 랙(대분류) 1~9와 그 중분류다. RACK 10 연구실 운영은 뺀다.
구독자가 고른 값은 랙 id('C03' = 그 랙 전체, 앞으로 생길 중분류 포함)와 중분류 id('C03-M2')다.
"""
import hashlib
import json
import re
from pathlib import Path

EXCLUDE_RACKS = {10}          # 연구실 운영
RAW = "https://raw.githubusercontent.com/adminmrobo/ahnboat_lab_cover_status/main/"
SITE = "https://adminmrobo.github.io/ahnboat_lab_cover_status/"


def load_catalog(src: str | None):
    """--src _src 처럼 원본 저장소 사본이 있으면 그 data/catalog.json, 없으면 인터넷에서 받는다."""
    if src:
        p = Path(src) / "data" / "catalog.json"
        return json.loads(p.read_text(encoding="utf-8"))
    import urllib.request
    with urllib.request.urlopen(RAW + "data/catalog.json", timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def load_updates(src: str | None):
    try:
        if src:
            return json.loads((Path(src) / "data" / "updates.json").read_text(encoding="utf-8"))
        import urllib.request
        with urllib.request.urlopen(RAW + "data/updates.json", timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return {"log": []}


def item_key(it: dict) -> str:
    """콘텐츠 하나를 가리키는 변하지 않는 열쇠. 주소가 있으면 주소, 없으면 분류+제목."""
    u = (it.get("site_url") or it.get("repo_url") or "").strip().rstrip("/")
    return u or f"{it.get('cat')}|{it.get('title')}"


def item_url(it: dict) -> str:
    for k in ("site_url", "repo_url"):
        if (it.get(k) or "").startswith("http"):
            return it[k]
    link = it.get("link") or ""
    for part in link.split(" "):
        if part.startswith("http"):
            return part
    return SITE + "catalog.html"


def mid_id(rack_id: str, given: str, name: str) -> str:
    """중분류 구독 id. 카탈로그 id가 그 랙 것('C03-M2', 'C05-O6')이면 그대로 쓰고,
    비었거나 여러 랙이 같이 쓰는 id('EXT')면 랙 id + 이름으로 만든 고정 id('C09-X1A2B3C')."""
    if re.fullmatch(r"C\d\d-[A-Z]\d{1,2}", given or "") and given.startswith(rack_id + "-"):
        return given
    return f"{rack_id}-X{hashlib.sha1(name.encode('utf-8')).hexdigest()[:6].upper()}"


def build_topics(cat: dict) -> dict:
    """구독 페이지가 읽는 분야 표. 공개 콘텐츠가 1편 이상인 중분류만 싣는다."""
    racks = [c for c in cat["categories"] if c.get("rack") not in EXCLUDE_RACKS]
    rack_ids = {c["name"]: c["id"] for c in racks}
    counts, mid_counts = {}, {}
    for it in cat["items"]:
        rid = rack_ids.get(it.get("cat"))
        if not rid:
            continue
        counts[rid] = counts.get(rid, 0) + 1
        mid_counts[(it["cat"], it.get("mid"))] = mid_counts.get((it["cat"], it.get("mid")), 0) + 1
    meta = {(m["cat"], m["name"]): m for m in cat.get("mids", [])}
    out = []
    for c in sorted(racks, key=lambda c: c["rack"]):
        # 카탈로그 중분류 순서를 따르고, 목록에 없는 중분류(콘텐츠에만 있는 이름)는 뒤에 붙인다
        names = [m["name"] for m in cat.get("mids", []) if m["cat"] == c["name"]]
        names += sorted({n for (cn, n) in mid_counts if cn == c["name"] and n and n not in names})
        mids = []
        for n in names:
            if not mid_counts.get((c["name"], n)):
                continue
            m = meta.get((c["name"], n), {})
            mids.append({"id": mid_id(c["id"], m.get("id", ""), n), "name": n,
                         "desc": m.get("desc", ""), "count": mid_counts[(c["name"], n)]})
        out.append({
            "id": c["id"], "rack": c["rack"], "name": c["name"], "en": c.get("tr", {}).get("en", ""),
            "color": c.get("color", "#374151"), "desc": c.get("desc", ""),
            "count": counts.get(c["id"], 0), "mids": mids,
        })
    return {"updated": cat.get("updated", ""), "racks": out}


def classify(it: dict, topics: dict):
    """콘텐츠 → (랙 id, 중분류 id 또는 None). 구독 분야가 아니면 (None, None)."""
    for r in topics["racks"]:
        if r["name"] == it.get("cat"):
            for m in r["mids"]:
                if m["name"] == it.get("mid"):
                    return r["id"], m["id"]
            return r["id"], None
    return None, None


def wants(sub: dict, rack_id: str, mid_id: str | None) -> bool:
    if rack_id in (sub.get("racks") or []):
        return True
    return bool(mid_id) and mid_id in (sub.get("mids") or [])
