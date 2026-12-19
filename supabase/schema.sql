-- ahnboat lab 새 콘텐츠 알림 (주간 메일) — Supabase 스키마
-- Supabase 대시보드 → SQL Editor에 통째로 붙여 넣고 Run.
-- 이메일은 이 데이터베이스에만 있다. 공개 저장소(GitHub)에는 두지 않는다.

create extension if not exists citext;

create table if not exists public.subscribers (
  id            uuid primary key default gen_random_uuid(),
  email         citext not null unique,
  racks         text[] not null default '{}',   -- 랙 전체 구독: 'C01' … 'C09'
  mids          text[] not null default '{}',   -- 중분류 구독: 'C03-M2' …
  status        text   not null default 'pending' check (status in ('pending','active')),
  token         uuid   not null default gen_random_uuid(),  -- 확인·설정·수신거부 링크용
  consent_at    timestamptz not null,           -- 개인정보 수집·이용 동의 시각
  created_at    timestamptz not null default now(),
  confirmed_at  timestamptz,
  confirm_sent_at timestamptz,                  -- 확인 메일을 마지막으로 보낸 시각(재발송 제한)
  last_issue    int                             -- 마지막으로 받은 회차
);
create unique index if not exists subscribers_token_idx on public.subscribers(token);

create table if not exists public.issues (
  no          int primary key,
  sender      text not null check (sender in ('haru','sia','moa')),
  sent_at     timestamptz not null default now(),
  items       int not null,
  recipients  int not null,
  web_url     text
);

-- 모든 접근은 서버 함수(service role)로만 한다. 익명 키로는 읽기·쓰기 모두 막힌다.
alter table public.subscribers enable row level security;
alter table public.issues      enable row level security;
revoke all on public.subscribers from anon, authenticated;
revoke all on public.issues      from anon, authenticated;
