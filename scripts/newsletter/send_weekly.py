"""주간 새 콘텐츠 알림 — 새 콘텐츠를 찾아 하루·시아·모아가 돌아가며 메일을 보낸다.

    # 미리 보기만 (보내지 않음, 상태도 안 바꿈) → newsletter/_preview/*.html
    python scripts/newsletter/send_weekly.py --src _src --dry-run
    # 실제 발송 (GitHub Actions가 매주 토요일 아침에 부름)
    SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… RESEND_API_KEY=… \
      python scripts/newsletter/send_weekly.py --src _src

하는 일
1. 원본 카탈로그(data/catalog.json)에서 구독 분야(랙 1~9)의 공개 콘텐츠를 읽고,
   newsletter/state.json의 seen(이미 알린 콘텐츠)에 없는 것을 '새 콘텐츠'로 본다.
   처음 실행이면 updates.json에서 최근 7일 안에 '새 공개'로 기록된 것만 새 콘텐츠로 삼는다(창간호).
2. 새 콘텐츠가 없으면 아무것도 보내지 않는다.
3. 구독자(Supabase, status=active)마다 고른 분야의 새 콘텐츠만 골라 메일을 만든다. 0편이면 그분께는 보내지 않는다.
4. Resend 일괄 발송(100통씩). 받은 분은 last_issue에 회차를 적어 다시 돌려도 두 번 가지 않는다.
5. 지난 호 웹판(newsletter/archive/NNN.html), 지난 호 목록(newsletter/index.html), 주간 소식 RSS(newsletter/issues.xml),
   state.json을 고친다. 이 파일들에는 이메일이 하나도 들어가지 않는다.
"""
import argparse
import datetime as dt
import html
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from email.utils import format_datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import build_topics, classify, item_key, item_url, load_catalog, load_updates, wants  # noqa: E402
import voices  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
NL = ROOT / "newsletter"
KST = dt.timezone(dt.timedelta(hours=9))
CFG = json.loads((NL / "config.json").read_text(encoding="utf-8"))
IMG = CFG["archive_url"] + "img/"
E = html.escape


# ───────────────────────── 새 콘텐츠 찾기 ─────────────────────────
def load_state():
    p = NL / "state.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return {"last_issue": 0, "last_sent": "", "seen": None, "issues": []}


def find_new(cat, updates, topics, state, today):
    """(새 콘텐츠 목록, 이번에 seen에 더할 열쇠 전부)"""
    pub_date = {}
    for e in updates.get("log", []):
        if e.get("kind") == "new" and e.get("link"):
            pub_date.setdefault(e["link"].rstrip("/"), e["date"])
    items = []
    for it in cat["items"]:
        rid, mid = classify(it, topics)
        if not rid:
            continue
        k = item_key(it)
        items.append(dict(it, _key=k, _rack=rid, _mid=mid, _date=pub_date.get(k, "")))
    all_keys = [x["_key"] for x in items]
    if state.get("seen") is None:                      # 창간호: 최근 N일 안에 새로 공개된 것만
        since = (today - dt.timedelta(days=CFG["first_issue_days"])).isoformat()
        new = [x for x in items if x["_date"] and x["_date"] >= since]
    else:
        seen = set(state["seen"])
        new = [x for x in items if x["_key"] not in seen]
    rank = {r["id"]: i for i, r in enumerate(topics["racks"])}
    mid_rank = {m["id"]: j for r in topics["racks"] for j, m in enumerate(r["mids"])}
    new.sort(key=lambda x: (rank[x["_rack"]], mid_rank.get(x["_mid"], 99), x["_date"] or "", x["title"]))
    return new, all_keys


def short_title(t):
    for sep in (" — ", " - ", " · ", " | "):
        if sep in t:
            t = t.split(sep)[0]
    return t.strip()


def pick_of(items):
    """추천 하나: 개념을 처음 잡아 주는 중분류(개념 지도 등)를 먼저, 없으면 맨 앞."""
    for x in items:
        if any(w in (x.get("mid") or "") for w in ("개념 지도", "기초", "LLM 이해", "확률·통계")):
            return short_title(x["title"])
    return short_title(items[0]["title"]) if items else ""


# ───────────────────────── 메일 그리기 ─────────────────────────
def kdate(iso):
    if not iso:
        return ""
    d = dt.date.fromisoformat(iso)
    return f"{d.month}월 {d.day}일 공개"


def trim(s, n):
    s = " ".join((s or "").split())
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def render(issue_no, date_iso, who, items, topics, links, web=False):
    """한 통의 메일(또는 웹판) HTML과 글자판. links: view, manage, unsub(웹판은 subscribe)"""
    c = voices.CREW[who]
    nxt = voices.CREW[voices.next_of(issue_no)]
    racks = {r["id"]: r for r in topics["racks"]}
    used = []
    for x in items:
        if x["_rack"] not in used:
            used.append(x["_rack"])
    say = voices.hello(who, issue_no, len(items), len(used), pick_of(items))
    bye = voices.BYE[who]
    d = dt.date.fromisoformat(date_iso)
    dstr = f"{d.year}년 {d.month}월 {d.day}일"

    blocks, text_blocks = [], []
    for rid in used:
        r = racks[rid]
        rows = []
        tlines = [f"■ RACK {r['rack']:02d} · {r['name']}"]
        for x in [x for x in items if x["_rack"] == rid]:
            url = item_url(x)
            meta = " › ".join(p.replace("_", " ") for p in [x.get("mid") or "", x.get("sub") or ""] if p)
            extra = [kdate(x["_date"])]
            if len(x.get("langs") or []) > 1:
                extra.append(f"{len(x['langs'])}개 언어")
            meta_line = " · ".join(p for p in [meta] + extra if p)
            summ = trim(x.get("summary"), CFG["summary_chars"])
            rows.append(
                f'<tr><td style="padding:10px 0 12px;border-bottom:1px solid #eef0f3;">'
                f'<a href="{E(url)}" style="color:#1f2937;font-size:16px;font-weight:bold;text-decoration:none;line-height:1.45;">{E(x["title"])}</a>'
                f'<div style="font-size:12px;color:#6b7280;margin-top:3px;">{E(meta_line)}</div>'
                + (f'<div style="font-size:14px;color:#374151;line-height:1.6;margin-top:5px;">{E(summ)}</div>' if summ else "")
                + "</td></tr>")
            tlines.append(f"- {x['title']}\n  {meta_line}\n  {url}")
        blocks.append(
            f'<tr><td style="padding:18px 0 4px;"><div style="border-left:6px solid {E(r["color"])};padding:2px 0 2px 10px;">'
            f'<div style="font:bold 11px/1.2 monospace;letter-spacing:.08em;color:{E(r["color"])};">RACK {r["rack"]:02d}</div>'
            f'<div style="font-size:17px;font-weight:bold;color:#1f2937;">{E(r["name"])}</div></div></td></tr>'
            + "".join(rows))
        text_blocks.append("\n".join(tlines))

    if web:
        foot_links = (f'<a href="{E(links["subscribe"])}" style="color:#1f2937;">메일로 받아 보기</a> · '
                      f'<a href="{E(CFG["archive_url"])}" style="color:#1f2937;">지난 호</a> · '
                      f'<a href="{E(CFG["archive_url"])}issues.xml" style="color:#1f2937;">RSS</a>')
        top_link = ""
    else:
        foot_links = (f'<a href="{E(links["manage"])}" style="color:#1f2937;">구독 설정 바꾸기</a> · '
                      f'<a href="{E(links["unsub"])}" style="color:#1f2937;">수신거부</a> · '
                      f'<a href="{E(CFG["archive_url"])}issues.xml" style="color:#1f2937;">RSS</a>')
        top_link = f'<a href="{E(links["view"])}" style="color:#6b7280;">웹에서 보기</a>'

    title = f"{issue_no}호 · {c['short']}의 새 콘텐츠 소식"
    html_doc = f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(CFG['brand'])} {E(title)}</title>
<meta name="description" content="{E(dstr)} · 새 콘텐츠 {len(items)}편 · {E(c['name'])}가 보내요">
</head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;">{E(trim(say, 90))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;"><tr><td align="center" style="padding:22px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;font-family:'Apple SD Gothic Neo','Malgun Gothic','IBM Plex Sans KR',sans-serif;color:#1f2937;">
<tr><td style="padding-bottom:6px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  <td style="font:bold 11px/1.4 monospace;letter-spacing:.1em;color:#6b7280;">AHNBOAT LAB · WEEKLY · {issue_no}호 · {E(dstr)}</td>
  <td align="right" style="font-size:12px;">{top_link}</td></tr></table>
</td></tr>
<tr><td style="padding:6px 0 4px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
  <td valign="top" width="96"><img src="{IMG}{c['img']}.png" width="96" height="96" alt="{E(c['name'])}" style="display:block;border:0;image-rendering:pixelated;"></td>
  <td valign="middle" style="padding-left:12px;"><div style="border:2px solid #1f2937;border-radius:10px;padding:12px 14px;font-size:15px;line-height:1.65;">
    <b>{E(c['name'])}</b><br>{E(say)}</div></td>
</tr></table></td></tr>
{''.join(blocks)}
<tr><td style="padding:22px 0 6px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
  <td valign="middle" width="56"><img src="{IMG}{nxt['img2']}.png" width="48" height="48" alt="{E(nxt['name'])}" style="display:block;border:0;image-rendering:pixelated;"></td>
  <td valign="middle" style="font-size:14px;color:#374151;">{E(bye)}</td></tr></table></td></tr>
<tr><td style="padding:14px 0 0;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.7;color:#6b7280;">
  {foot_links}<br>
  {'이 메일은 ahnboat.xyz 새 콘텐츠 알림을 신청하신 분께 보내요. 수신거부를 누르면 이메일 기록이 바로 지워져요.<br>' if not web else ''}
  {E(CFG['operator'])} · <a href="{E(CFG['home_url'])}" style="color:#6b7280;">ahnboat.xyz</a> · 문의 {E(CFG['contact'])}
</td></tr>
</table></td></tr></table></body></html>
"""
    text = (f"[{CFG['brand']}] {title} ({dstr})\n\n{c['name']}: {say}\n\n" + "\n\n".join(text_blocks) +
            f"\n\n{bye}\n\n" + ("" if web else f"구독 설정 바꾸기: {links['manage']}\n수신거부: {links['unsub']}\n") +
            f"{CFG['operator']} · 문의 {CFG['contact']}\n")
    subject = f"[{CFG['brand']}] {issue_no}호 · " + c["subject"].format(n=len(items))
    return html_doc, text, subject


# ───────────────────────── Supabase · Resend ─────────────────────────
def http(method, url, headers, body=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers=dict(headers, **({"content-type": "application/json"} if data else {})))
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read().decode("utf-8")
                return json.loads(raw) if raw.strip() else None
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "replace")
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(2 * (attempt + 1)); continue
            raise RuntimeError(f"{method} {url.split('?')[0]} → {e.code} {msg[:300]}")


class Supa:
    def __init__(self):
        self.base = os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/"
        k = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
        self.h = {"apikey": k, "Authorization": f"Bearer {k}"}

    def active(self, issue_no):
        out, off = [], 0
        while True:
            q = (f"subscribers?status=eq.active&or=(last_issue.is.null,last_issue.lt.{issue_no})"
                 f"&select=id,email,token,racks,mids&order=created_at&limit=1000&offset={off}")
            rows = http("GET", self.base + q, self.h) or []
            out += rows
            if len(rows) < 1000:
                return out
            off += 1000

    def mark(self, ids, issue_no):
        for i in range(0, len(ids), 100):
            part = ",".join(ids[i:i + 100])
            http("PATCH", self.base + f"subscribers?id=in.({part})", dict(self.h, Prefer="return=minimal"), {"last_issue": issue_no})

    def log_issue(self, row):
        http("POST", self.base + "issues", dict(self.h, Prefer="resolution=merge-duplicates,return=minimal"), row)

    def expire_pending(self, days):
        cut = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).isoformat()
        http("DELETE", self.base + f"subscribers?status=eq.pending&created_at=lt.{urllib.parse.quote(cut)}",
             dict(self.h, Prefer="return=minimal"))


def resend_batch(mails):
    key = os.environ["RESEND_API_KEY"]
    sent = 0
    for i in range(0, len(mails), 100):
        http("POST", os.environ.get("RESEND_API_BASE", "https://api.resend.com") + "/emails/batch", {"Authorization": f"Bearer {key}"}, mails[i:i + 100])
        sent += len(mails[i:i + 100])
        time.sleep(0.7)                                  # 초당 2회 제한
    return sent


# ───────────────────────── 지난 호·RSS ─────────────────────────
def write_archive(state):
    rows = "".join(
        f'<li><a href="archive/{i["no"]:03d}.html">{i["no"]}호 · {E(i["date"])} · {E(voices.CREW[i["sender"]]["name"])}</a>'
        f' <small>새 콘텐츠 {i["items"]}편</small></li>'
        for i in sorted(state["issues"], key=lambda x: -x["no"]))
    (NL / "index.html").write_text(f"""<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>지난 호 · ahnboat lab 주간 소식</title>
<link rel="alternate" type="application/rss+xml" title="ahnboat lab 주간 소식" href="issues.xml">
<style>body{{margin:0;background:#fff;color:#1f2937;font:15px/1.7 "IBM Plex Sans KR",system-ui,sans-serif}}
.w{{max-width:760px;margin:0 auto;padding:28px 16px}}a{{color:#1f2937}}small{{color:#6b7280}}
.k{{font:bold 12px monospace;letter-spacing:.12em;color:#6b7280}}img{{image-rendering:pixelated}}</style></head>
<body><div class="w"><div class="k">AHNBOAT LAB · WEEKLY NEWSLETTER</div>
<h1>지난 호 모아 보기</h1>
<p><img src="img/haru.png" width="64" alt="조수 하루"><img src="img/sia.png" width="64" alt="인턴 시아"><img src="img/moa.png" width="64" alt="인턴 모아"></p>
<p>하루·시아·모아가 돌아가며 보낸 주간 새 콘텐츠 소식이에요. <a href="../subscribe/">메일로 받아 보기</a> · <a href="issues.xml">RSS</a></p>
<ul>{rows or "<li>아직 보낸 호가 없어요. 첫 호는 곧 나와요.</li>"}</ul></div></body></html>
""", encoding="utf-8")

    now = format_datetime(dt.datetime.now(KST))
    items = "".join(f"""
    <item>
      <title>{E(f'{i["no"]}호 · {voices.CREW[i["sender"]]["name"]} · 새 콘텐츠 {i["items"]}편')}</title>
      <link>{CFG['archive_url']}archive/{i['no']:03d}.html</link>
      <guid isPermaLink="true">{CFG['archive_url']}archive/{i['no']:03d}.html</guid>
      <pubDate>{format_datetime(dt.datetime.fromisoformat(i['date']).replace(hour=8, tzinfo=KST))}</pubDate>
      <description>{E(i.get('summary', ''))}</description>
    </item>""" for i in sorted(state["issues"], key=lambda x: -x["no"])[:30])
    (NL / "issues.xml").write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>ahnboat lab 주간 소식</title>
    <link>{CFG['archive_url']}</link>
    <description>ahnboat.xyz에 새로 공개된 콘텐츠를 하루·시아·모아가 매주 돌아가며 정리해요.</description>
    <language>ko</language>
    <lastBuildDate>{now}</lastBuildDate>
    <copyright>CC BY-NC 4.0 · 안상선 ((주)M-Robo)</copyright>
    <atom:link href="{CFG['archive_url']}issues.xml" rel="self" type="application/rss+xml"/>{items}
  </channel>
</rss>
""", encoding="utf-8")


# ───────────────────────── 실행 ─────────────────────────
SAMPLE_SUBS = [  # 미리 보기용 가상 구독자 (이메일 없음)
    {"id": "all", "token": "00000000-0000-0000-0000-000000000000", "racks": [f"C0{i}" for i in range(1, 10)], "mids": []},
    {"id": "ai", "token": "00000000-0000-0000-0000-000000000000", "racks": ["C03", "C04"], "mids": ["C08-A6"]},
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", help="원본 ahnboat_lab_cover_status 사본 경로")
    ap.add_argument("--dry-run", action="store_true", help="보내지 않고 미리 보기만")
    ap.add_argument("--today", help="기준일 YYYY-MM-DD (시험용)")
    a = ap.parse_args()

    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(KST).date()
    cat, upd = load_catalog(a.src), load_updates(a.src)
    topics = build_topics(cat)
    state = load_state()
    new, all_keys = find_new(cat, upd, topics, state, today)
    issue_no = state["last_issue"] + 1
    who = voices.sender_of(issue_no)
    print(f"기준일 {today} · 다음 회차 {issue_no}호 · 보내는 사람 {voices.CREW[who]['name']} · 새 콘텐츠 {len(new)}편")
    for x in new:
        print(f"  [{x['_rack']}] {x['title']}  ({x['_date'] or '날짜 모름'})")

    if os.environ.get("SUPABASE_URL") and not os.environ.get("FUNCTION_URL"):
        os.environ["FUNCTION_URL"] = os.environ["SUPABASE_URL"].rstrip("/") + "/functions/v1/newsletter"
    have_keys = all(os.environ.get(k) for k in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY"))
    dry = a.dry_run or not have_keys
    if not a.dry_run and not have_keys:
        print("비밀값이 없어 미리 보기만 만든다 (SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY·RESEND_API_KEY).")

    if dry:
        global IMG
        IMG = "../img/"                                  # 미리 보기는 저장소 안 그림으로
        out = NL / "_preview"
        out.mkdir(exist_ok=True)
        items = new or []
        if not items:                                   # 새 콘텐츠가 없어도 모양은 볼 수 있게 최근 것으로
            items, _ = find_new(cat, upd, topics, {"seen": None}, today + dt.timedelta(days=0))
            items = items or []
        for w in voices.ORDER:
            no = issue_no + ((voices.ORDER.index(w) - voices.ORDER.index(who)) % 3)
            for s in SAMPLE_SUBS:
                mine = [x for x in items if wants(s, x["_rack"], x["_mid"])]
                if not mine:
                    continue
                links = {"view": f"{CFG['archive_url']}archive/{no:03d}.html", "manage": f"{CFG['page_url']}?token={s['token']}",
                         "unsub": "#unsubscribe"}
                h, t, subj = render(no, today.isoformat(), w, mine, topics, links)
                (out / f"{no:03d}_{w}_{s['id']}.html").write_text(h, encoding="utf-8")
                (out / f"{no:03d}_{w}_{s['id']}.txt").write_text(subj + "\n\n" + t, encoding="utf-8")
        print(f"미리 보기 → {out.relative_to(ROOT)}/ (상태는 바꾸지 않음)")
        return

    if not new:
        print("새 콘텐츠가 없어 이번 주는 보내지 않는다.")
        if state.get("seen") is None:
            state["seen"] = all_keys
            (NL / "state.json").write_text(json.dumps(state, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        return

    supa = Supa()
    fn = os.environ["FUNCTION_URL"].rstrip("/")
    subs = supa.active(issue_no)
    view = f"{CFG['archive_url']}archive/{issue_no:03d}.html"
    mails, ids = [], []
    for s in subs:
        mine = [x for x in new if wants(s, x["_rack"], x["_mid"])]
        if not mine:
            continue
        unsub = f"{fn}?action=unsubscribe&token={s['token']}"
        links = {"view": view, "manage": f"{CFG['page_url']}?token={s['token']}", "unsub": unsub}
        h, t, subj = render(issue_no, today.isoformat(), who, mine, topics, links)
        mails.append({
            "from": f"{voices.CREW[who]['short']} · {CFG['brand']} <{CFG['from_addr']}>",
            "to": [s["email"]], "reply_to": CFG["reply_to"], "subject": subj, "html": h, "text": t,
            "headers": {"List-Unsubscribe": f"<{unsub}>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"},
        })
        ids.append(s["id"])
    print(f"구독자 {len(subs)}명 중 {len(mails)}명에게 보낸다.")
    sent = resend_batch(mails) if mails else 0
    if ids:
        supa.mark(ids, issue_no)

    # 웹판(전체 분야) · 상태 · RSS — 이메일은 들어가지 않는다
    h, _, _ = render(issue_no, today.isoformat(), who, new, topics, {"subscribe": CFG["page_url"]}, web=True)
    (NL / "archive").mkdir(exist_ok=True)
    (NL / "archive" / f"{issue_no:03d}.html").write_text(h, encoding="utf-8")
    rack_names = {r["id"]: r["name"] for r in topics["racks"]}
    summary = " / ".join(f"{rack_names[x['_rack']]}: {short_title(x['title'])}" for x in new[:12])
    state["issues"].append({"no": issue_no, "date": today.isoformat(), "sender": who, "items": len(new),
                            "recipients": sent, "summary": summary})
    state.update(last_issue=issue_no, last_sent=today.isoformat(),
                 seen=sorted(set(state.get("seen") or []) | set(all_keys)))
    (NL / "state.json").write_text(json.dumps(state, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    write_archive(state)
    supa.log_issue({"no": issue_no, "sender": who, "items": len(new), "recipients": sent, "web_url": view})
    supa.expire_pending(CFG["pending_expire_days"])
    print(f"{issue_no}호 발송 끝: {sent}통")


if __name__ == "__main__":
    main()
