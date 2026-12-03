# ahnboat-mcp — ahnboat lab 개념 지도를 로컬 LLM에

ahnboat.xyz 해설 콘텐츠의 개념 지도(개념 약 6,700개, 관계 약 7,800개)를 **내 PC의 AI**가 도구로 쓰게 해 주는 작은 MCP 서버입니다.

- 서버를 따로 띄우지 않습니다. 내 PC에서 돌며, GitHub Pages에 있는 정적 스냅샷(`snapshot/`)을 **읽기만** 합니다.
- 처음 한 번 약 7MB를 내려받아 저장하고, 그 뒤에는 바뀌었을 때만 다시 받습니다. 인터넷이 끊겨도 저장한 사본으로 동작합니다.
- 판단은 AI가 합니다. 이 서버는 개념 찾기와 지시문 조립만 합니다(웹 [연구실 도구함](https://adminmrobo.github.io/ahnboat_ontology_feed/)과 같은 방식).

## 도구

| 도구 | 하는 일 |
|---|---|
| `list_fields` | 분야 목록, 분야별 개념 수, 기준일 |
| `search_concepts` | 낱말·짧은 문장으로 개념 찾기 (정의·출처 URL·id) |
| `get_concept` | 개념 하나의 정의, 출처, 나가는·들어오는 관계, 실린 해설 시리즈 |
| `find_contents` | 해설 시리즈를 제목 낱말이나 분야로 찾기 |
| `verify_idea` | 아이디어에 관련된 개념(직접·관계로 이어진 것·다른 분야)과 검증 지시를 돌려줌 — 웹 '아이디어 검증하기' v1.5와 같은 개념 찾기 |
| `check_links` | AI 답에 쓴 ahnboat lab 링크가 실제로 있는지 대조 (지어낸 링크 걸러 내기) |

## 설치와 실행

[uv](https://docs.astral.sh/uv/)가 있으면 설치 없이 바로 실행됩니다.

```bash
uvx --from "git+https://github.com/adminmrobo/ahnboat_ontology_feed#subdirectory=mcp" ahnboat-mcp --warm
```

`--warm`은 스냅샷만 내려받고 끝내는 확인용입니다. "스냅샷 준비 완료"가 나오면 됩니다.

### MCP 클라이언트 설정

MCP를 지원하는 클라이언트(LM Studio, Claude Desktop 등)의 MCP 설정 파일에 넣습니다. 설정 파일 위치와 지원 여부는 클라이언트 버전마다 다르니 각 클라이언트 안내를 확인하세요.

```json
{
  "mcpServers": {
    "ahnboat": {
      "command": "uvx",
      "args": ["--from", "git+https://github.com/adminmrobo/ahnboat_ontology_feed#subdirectory=mcp", "ahnboat-mcp"]
    }
  }
}
```

로컬 모델은 도구 호출(tool calling)을 지원하는 모델을 고르세요. 작은 모델일수록 `verify_idea` 하나로 시작하는 편이 안정적입니다.

### 예시 질문

- "ahnboat 도구로 '네트워크 외부성과 신경망 연결 구조는 같은 원리로 학습 효과를 설명할 수 있다'는 아이디어를 검증해 줘."
- "경사하강법을 이해하려면 먼저 무엇을 알아야 하는지 ahnboat 개념 지도에서 찾아 줘."
- "방금 답에 쓴 링크를 check_links로 확인해 줘."

## 환경 변수

| 이름 | 뜻 |
|---|---|
| `AHNBOAT_DATA_DIR` | 이미 내려받은 `snapshot` 폴더를 직접 씀 (인터넷 접속 안 함) |
| `AHNBOAT_CACHE` | 캐시 폴더 (기본 `~/.cache/ahnboat-mcp`, Windows `%LOCALAPPDATA%\ahnboat-mcp`) |
| `AHNBOAT_REFRESH_HOURS` | 새 스냅샷 확인 간격 (기본 6시간) |
| `AHNBOAT_BASE` | 스냅샷 주소 (기본 GitHub Pages) |

## 데이터와 라이선스

- 스냅샷: [manifest](https://adminmrobo.github.io/ahnboat_ontology_feed/snapshot/manifest.json) · [concepts.jsonl](https://adminmrobo.github.io/ahnboat_ontology_feed/snapshot/concepts.jsonl) · [contents.jsonl](https://adminmrobo.github.io/ahnboat_ontology_feed/snapshot/contents.jsonl). 스키마 1.x를 읽으며, 2.0이 되면 이 서버도 새 버전이 필요합니다.
- 데이터 라이선스는 **CC BY-NC 4.0**입니다. 근거로 쓸 때는 개념 이름과 출처 URL, 출처 표기(안상선, ahnboat lab)를 함께 적어 주세요. 상업적 이용은 별도로 문의해 주세요.
- AHNBOAT·조수 하루·시아모아 이름과 캐릭터는 상표 출원 중이며 캐릭터 저작권 등록을 신청했습니다. 스냅샷에는 캐릭터 그림이 들어 있지 않습니다.

## 고칠 때

- `search.py`의 개념 찾기는 `assets/labkit.js`의 `toks()`·`findConcepts()`·`checkLinks()`를 옮긴 것입니다. 웹 도구의 점수 규칙을 바꾸면 이 파일도 함께 고칩니다.
- 버전: `src/ahnboat_mcp/__init__.py`와 `pyproject.toml`의 `version`을 함께 올립니다.
