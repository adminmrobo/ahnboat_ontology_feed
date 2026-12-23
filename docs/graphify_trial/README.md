# Graphify 시험 적용 (2026-12-23)

원본 데이터와 페이지는 고치지 않았습니다. 저장소 복사본에 Graphify 0.9.132를 돌린 결과와, 온톨로지에서 찾은 검토 목록만 담았습니다.

## 1. 코드 지도

| 항목 | 값 |
|---|---|
| 실행 | `graphify extract . --code-only` (AI 호출 0, 약 3초) |
| 읽은 파일 | 208개 중 코드 37개 |
| 읽지 않은 파일 | 문서 52 · 그림 69 (코드 전용 선택) · 지원하지 않는 형식 50 (`.jsonld`, `.xml` 등) |
| 그래프 | 점 374 · 연결 601 · 묶음 19 |
| 연결 표시 | EXTRACTED 548 · INFERRED 53 |

**온톨로지 본체(`ontology/*.jsonld`)는 읽지 않습니다.** 기존 온톨로지를 Graphify가 대신할 수는 없습니다.

**HTML에서 부르는 곳이 빠집니다.** `affected "nav()"`는 `labkit.js` 한 곳만 답하지만, 글자 검색으로는 HTML 6개(`index`·`check`·`review`·`deck`·`layers`·`character`)가 `LabKit.nav(`를 부릅니다. `labkit.js`를 고칠 때는 글자 검색으로 다시 확인해야 합니다.

파이썬 쪽은 잘 이어졌습니다. `mcp`의 `load()`를 물으면 영향받는 함수 9개와 파일 2개를 줄 번호와 함께 답합니다.

## 2. 온톨로지 지도

`snapshot/concepts.jsonl`(개념 8,440 · 관계 9,798)을 Graphify 형식으로 바꿔 묶음을 계산했습니다. 허브 상위는 경사하강법(52) · 합성곱 신경망(51) · 과적합(44) · LSTM(42) · 트랜스포머와 셀프 어텐션(40)입니다.

| 검토 목록 | 수 | 파일 |
|---|---|---|
| 여러 시리즈에 같은 이름으로 있지만 직접 관계가 하나도 없는 묶음 | 439 | `same_name_candidates.csv` |
| └ 영문 이름도 같거나 비어 있음 (먼저 볼 것) | 281 | 〃 |
| └ 영문 이름이 다름 (뜻이 다를 수 있음) | 158 | 〃 |
| 관계가 하나도 없는 개념 | 661 | `isolated_concepts.csv` |

- 이름이 같아도 뜻이 다를 수 있습니다. '정규화'는 normalization과 regularization이 섞여 있습니다. 자동으로 합치지 말고 사람이 확인합니다.
- 이 목록은 id·이름·관계를 직접 세어 만들었습니다. Graphify는 묶음 번호를 붙이는 데만 썼습니다.
- Graphify는 한 페이지 안의 같은 이름 개념을 하나로 합쳐 32개가 줄었습니다(8,440 → 8,408).

## 다시 돌리기

```bash
uv tool install "graphifyy[leiden,sql]"
mkdir -p /tmp/onto/graphify-out /tmp/out
python3 docs/graphify_trial/onto2graph.py . /tmp/onto/graphify-out/graph.json
(cd /tmp/onto && graphify cluster-only . --no-label)
python3 docs/graphify_trial/analyze.py . /tmp/onto/graphify-out/graph.json /tmp/out
```
