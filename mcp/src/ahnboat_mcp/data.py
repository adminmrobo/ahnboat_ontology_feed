"""스냅샷 내려받기와 캐시.

GitHub Pages에 있는 정적 파일(snapshot/manifest.json, concepts.jsonl, contents.jsonl)만 읽는다.
처음 한 번 내려받아 사용자 PC에 저장하고, 그 뒤에는 manifest의 sha256이 바뀌었을 때만 다시 받는다.
인터넷이 안 되면 저장해 둔 사본으로 동작한다.

환경 변수
  AHNBOAT_BASE      스냅샷을 받을 주소 (기본: https://adminmrobo.github.io/ahnboat_ontology_feed/)
  AHNBOAT_DATA_DIR  이미 내려받은 snapshot 폴더를 직접 쓸 때 (이때는 인터넷에 접속하지 않는다)
  AHNBOAT_CACHE     캐시 폴더 (기본: ~/.cache/ahnboat-mcp, Windows는 %LOCALAPPDATA%\\ahnboat-mcp)
  AHNBOAT_REFRESH_HOURS  manifest를 다시 확인하는 간격 (기본 6시간)
"""
import hashlib
import json
import os
import sys
import time
import urllib.request

BASE = os.environ.get("AHNBOAT_BASE", "https://adminmrobo.github.io/ahnboat_ontology_feed/").rstrip("/") + "/"
SUPPORTED_MAJOR = "1"
UA = {"User-Agent": "ahnboat-mcp"}


def cache_dir():
    if os.environ.get("AHNBOAT_CACHE"):
        d = os.environ["AHNBOAT_CACHE"]
    elif sys.platform == "win32" and os.environ.get("LOCALAPPDATA"):
        d = os.path.join(os.environ["LOCALAPPDATA"], "ahnboat-mcp")
    else:
        d = os.path.join(os.path.expanduser("~"), ".cache", "ahnboat-mcp")
    os.makedirs(d, exist_ok=True)
    return d


def _get(url, timeout=60):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _log(msg):
    print("[ahnboat-mcp] " + msg, file=sys.stderr)


def _check_schema(manifest):
    v = str(manifest.get("schema_version", ""))
    if v.split(".")[0] != SUPPORTED_MAJOR:
        raise RuntimeError("스냅샷 스키마 %s는 이 서버(%s.x 지원)와 맞지 않습니다. ahnboat-mcp를 새 버전으로 다시 설치하세요." % (v, SUPPORTED_MAJOR))


def _read_jsonl(raw):
    return [json.loads(line) for line in raw.decode("utf-8").splitlines() if line.strip()]


def load():
    """(manifest, concepts, contents)를 돌려준다."""
    local = os.environ.get("AHNBOAT_DATA_DIR")
    if local:
        with open(os.path.join(local, "manifest.json"), encoding="utf-8") as f:
            manifest = json.load(f)
        _check_schema(manifest)
        with open(os.path.join(local, "concepts.jsonl"), "rb") as f:
            concepts = _read_jsonl(f.read())
        with open(os.path.join(local, "contents.jsonl"), "rb") as f:
            contents = _read_jsonl(f.read())
        return manifest, concepts, contents

    cdir = cache_dir()
    mpath = os.path.join(cdir, "manifest.json")
    stamp = os.path.join(cdir, ".checked")
    hours = float(os.environ.get("AHNBOAT_REFRESH_HOURS", "6"))
    old = None
    if os.path.exists(mpath):
        with open(mpath, encoding="utf-8") as f:
            old = json.load(f)

    fresh = old is not None and os.path.exists(stamp) and time.time() - os.path.getmtime(stamp) < hours * 3600
    manifest = old
    if not fresh:
        try:
            manifest = json.loads(_get(BASE + "snapshot/manifest.json").decode("utf-8"))
            _check_schema(manifest)
            for key in ("concepts", "contents"):
                info = manifest["files"][key]
                path = os.path.join(cdir, key + ".jsonl")
                same = old and old.get("files", {}).get(key, {}).get("sha256") == info["sha256"] and os.path.exists(path)
                if not same:
                    _log("내려받는 중: %s (%.1f MB)" % (info["url"], info["bytes"] / 1e6))
                    raw = _get(info["url"], timeout=180)
                    if hashlib.sha256(raw).hexdigest() != info["sha256"]:
                        raise RuntimeError("%s 내려받기가 손상되었습니다 (sha256 불일치)" % key)
                    with open(path + ".tmp", "wb") as f:
                        f.write(raw)
                    os.replace(path + ".tmp", path)
            with open(mpath, "w", encoding="utf-8") as f:
                json.dump(manifest, f, ensure_ascii=False)
            with open(stamp, "w") as f:
                f.write(str(time.time()))
        except Exception as e:  # 인터넷이 안 되면 저장해 둔 사본으로
            if old is None:
                raise RuntimeError("스냅샷을 내려받지 못했고 저장해 둔 사본도 없습니다: %s" % e)
            _log("새 스냅샷 확인 실패, 저장해 둔 사본(%s)으로 동작: %s" % (old.get("updated"), e))
            manifest = old

    with open(os.path.join(cdir, "concepts.jsonl"), "rb") as f:
        concepts = _read_jsonl(f.read())
    with open(os.path.join(cdir, "contents.jsonl"), "rb") as f:
        contents = _read_jsonl(f.read())
    return manifest, concepts, contents
