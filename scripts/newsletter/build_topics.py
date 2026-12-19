"""구독 페이지의 분야 표 subscribe/topics.json 만들기.

    python scripts/newsletter/build_topics.py --src _src     # 원본 사본으로 (Actions)
    python scripts/newsletter/build_topics.py                # 인터넷에서 원본 받기
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import build_topics, load_catalog  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--src")
    a = ap.parse_args()
    t = build_topics(load_catalog(a.src))
    out = ROOT / "subscribe" / "topics.json"
    out.write_text(json.dumps(t, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"분야 표: 랙 {len(t['racks'])}개, 중분류 {sum(len(r['mids']) for r in t['racks'])}개 → {out.relative_to(ROOT)}")
