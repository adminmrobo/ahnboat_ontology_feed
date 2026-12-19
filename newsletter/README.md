# 주간 새 콘텐츠 알림 (이메일 구독) — 설치·운영 안내

ahnboat.xyz에 새로 공개된 콘텐츠를 **관심 주제(랙 9개 중 고른 것)만** 골라 **매주 토요일 아침 한 통**으로 보낸다. 보내는 사람은 회차마다 **조수 하루 → 인턴 시아 → 인턴 모아** 순서로 돌아간다(1·4·7호 하루, 2·5·8호 시아, 3·6·9호 모아).

| 주소 | 내용 |
|---|---|
| `subscribe/` | 구독 페이지 — 관심 주제 9개(홈 카탈로그의 랙 1~9, RACK 10 연구실 운영 제외)만 고르기. 세부 분야(중분류)는 묻지 않는다, 이메일·동의, `?token=…` 설정 바꾸기, `?embed=1` 홈 끼워 넣기 |
| `newsletter/` | 지난 호 목록, `issues.xml` 주간 소식 RSS, `archive/NNN.html` 호별 웹판 |
| `supabase/` | 구독자 데이터베이스 스키마와 서버 함수(등록·확인·설정·수신거부) |
| `scripts/newsletter/` | `build_topics.py` 분야 표, `send_weekly.py` 주간 발송, `voices.py` 하루·시아·모아의 말 |
| `.github/workflows/newsletter.yml` | 매주 토요일 08:37(KST) 발송, 수동 실행 시 미리 보기 |

## 흐름 한눈에

```
[방문자] subscribe/ ──등록──▶ [Supabase 함수 newsletter] ──확인 메일(하루)──▶ [방문자 메일함]
                                       │                               │ 버튼 누름
                                       ▼                               ▼
                               subscribers 표 (pending) ──────────▶ active
[매주 토요일] GitHub Actions ─ catalog.json에서 새 콘텐츠 찾기 ─ active 구독자 읽기 ─ Resend로 발송
                           └─ archive/NNN.html · issues.xml · state.json 커밋 (이메일 없음)
```

- **새 콘텐츠**: 원본 `ahnboat_lab_cover_status/data/catalog.json`(공개일이 지난 공개 콘텐츠만 들어 있음)에서 `state.json`의 `seen`에 없는 것. 첫 호는 `updates.json`의 최근 7일 '새 공개'만 담는다. 새 콘텐츠가 없는 주에는 보내지 않는다.
- **구독자별 거르기**: 고른 주제(랙 `C03` 등)의 새 콘텐츠만 담는다. 걸러서 0편이면 그분께는 보내지 않는다. 너무 잘게 고르면 받는 분이 부담스럽고 비는 주도 많아져서 중분류는 묻지 않는다(서버·발송기는 예전 중분류 값 `C03-M4`도 읽을 수 있게 남겨 둠).
- **두 번 보내지 않기**: 받은 분은 `last_issue`에 회차가 적힌다. 발송 도중 멈춰도 다시 돌리면 못 받은 분께만 간다.
- **개인정보**: 이메일은 Supabase에만 있다. 저장소에 커밋되는 파일(`state.json`·웹판·RSS)에는 이메일이 없다. 수신거부 = 행 삭제, 확인하지 않은 신청은 7일 뒤 삭제.

## 처음 한 번 설치 (순서대로)

### 1. Resend — 보내는 곳
1. https://resend.com 가입 → **Domains → Add Domain** → `ahnboat.xyz`.
2. 화면에 나온 DNS 기록(SPF용 TXT, DKIM용 TXT 등)을 ahnboat.xyz 도메인 관리 화면에 그대로 넣고 **Verify**. 몇 분~몇 시간 걸린다.
3. **API Keys → Create** (권한 Sending access) → 키를 복사해 둔다.
4. 무료 플랜은 **하루 100통·월 3,000통**. 구독자가 100명을 넘으면 Pro로 올려야 한 번에 다 나간다.

### 2. Supabase — 구독자 저장
1. 기존 조직에 새 프로젝트(예: `ahnboat-newsletter`)를 만든다. 지역은 Seoul(ap-northeast-2) 권장.
2. **SQL Editor**에 `supabase/schema.sql`을 붙여 넣고 Run.
3. 서버 함수 배포 (내 컴퓨터에서 Supabase CLI):
   ```bash
   supabase login
   supabase link --project-ref <프로젝트 ref>
   supabase secrets set RESEND_API_KEY=re_xxx \
     MAIL_FROM="하루 · ahnboat lab <news@ahnboat.xyz>" \
     PAGE_URL=https://adminmrobo.github.io/ahnboat_ontology_feed/subscribe/
   supabase functions deploy newsletter --no-verify-jwt
   ```
   CLI가 없으면 대시보드 **Edge Functions → Deploy a new function → Via Editor**에서 이름 `newsletter`로 `index.ts` 내용을 붙여 넣고, **Verify JWT를 끈다**. 비밀값은 **Edge Functions → Secrets**에서 같은 이름으로 넣는다.
4. **Project Settings → API**에서 Project URL과 `service_role` 키를 복사해 둔다(service_role은 어디에도 공개하지 않는다).

### 3. 구독 페이지 열기
`subscribe/config.js`의 `FUNCTION_URL`에 `https://<프로젝트 ref>.supabase.co/functions/v1/newsletter`를 넣고 커밋한다. 비어 있는 동안은 페이지가 '준비 중'으로 열리고 신청 단추가 잠긴다.

### 4. GitHub 비밀값
이 저장소 **Settings → Secrets and variables → Actions → New repository secret**:

| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | `https://<프로젝트 ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role 키 |
| `RESEND_API_KEY` | Resend API 키 |

비밀값이 없으면 예약 실행도 **미리 보기만** 만들고 아무것도 보내지 않는다(상태도 안 바뀜).

### 5. 시험
1. 구독 페이지에서 본인 메일로 신청 → 확인 메일(하루) → 버튼 → 페이지에 '구독이 시작됐어요'.
2. **Actions → 주간 새 콘텐츠 알림 보내기 → Run workflow**(dry_run 켠 채) → 결과물 `newsletter-preview`를 받아 하루·시아·모아 세 가지 모양을 확인.
3. 첫 실제 발송은 토요일 예약을 기다리거나, Run workflow에서 dry_run을 끄고 돌린다.

### 6. 홈(ahnboat.xyz)에 붙이기
`docs/wp_subscribe_block.html`을 워드프레스 '사용자 정의 HTML' 블록에 붙인다. 홈의 다른 상자와 같은 `iframe.ahnboat-embed` 약속을 써서 높이가 자동으로 맞는다.

## 평소 운영

| 하고 싶은 것 | 방법 |
|---|---|
| 발송 요일·시각 바꾸기 | `newsletter.yml`의 `cron`(UTC 기준. 토 08:37 KST = 금 23:37 UTC), 페이지 문구는 `subscribe/config.js`의 `SEND_DAY` |
| 하루·시아·모아 말 바꾸기 | `scripts/newsletter/voices.py`의 `HELLO`·`BYE`·`subject`. 회차마다 문장이 돌아간다 |
| 보내는 주소·문의처 | `newsletter/config.json`(`from_addr`는 Resend에서 인증한 도메인이어야 함) |
| 구독자 수 보기 | Supabase **Table Editor → subscribers** (status=active) / 호별 기록은 `issues` 표 |
| 어떤 콘텐츠를 알리지 않으려면 | 발송 전에 `state.json`의 `seen`에 그 콘텐츠 주소를 넣는다 |
| 한 주 쉬기 | Actions에서 이 워크플로를 Disable |
| 미리 보기만 내 컴퓨터에서 | `python3 scripts/newsletter/send_weekly.py --dry-run` → `newsletter/_preview/` |

## 법·예절 점검표
- 확인 메일 버튼을 눌러야 구독이 시작된다(이중 확인).
- 모든 메일 아래에 설정 바꾸기·수신거부 링크, 메일 프로그램의 '구독 취소' 단추(`List-Unsubscribe` 한 번에 수신거부)도 된다.
- 개인정보 수집·이용 안내(모으는 것·쓰는 곳·보관 기간·맡기는 곳·동의 거부)는 구독 페이지에 있다.
- 이 소식은 자체 콘텐츠 안내(정보성)다. 광고·유료 상품 안내를 섞게 되면 제목 앞에 `(광고)` 표시와 사업자 정보를 더해야 한다(정보통신망법 제50조).
