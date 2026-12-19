// ahnboat lab 새 콘텐츠 알림 — 구독 서버 함수 (Supabase Edge Function)
//
// 한 함수가 다섯 가지 일을 한다. 구독 페이지(subscribe/)와 메일 속 링크가 부른다.
//   POST {action:"subscribe", email, racks, mids, consent, hp}  등록 + 확인 메일(하루가 보냄)
//   GET  ?action=confirm&token=…                                  확인 → 구독 시작, 페이지로 돌려보냄
//   GET  ?action=get&token=…                                      설정 불러오기(이메일은 가려서)
//   POST {action:"update", token, racks, mids}                    분야 바꾸기
//   GET/POST ?action=unsubscribe&token=…                          수신거부 = 기록 바로 삭제
//
// 비밀값(supabase secrets set …): RESEND_API_KEY, MAIL_FROM, PAGE_URL
// SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY는 Supabase가 자동으로 넣어 준다.
// 배포: supabase functions deploy newsletter --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);
const RESEND_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const MAIL_FROM = Deno.env.get("MAIL_FROM") ?? "하루 · ahnboat lab <news@ahnboat.xyz>";
const PAGE_URL = (Deno.env.get("PAGE_URL") ??
  "https://adminmrobo.github.io/ahnboat_ontology_feed/subscribe/").replace(/\/?$/, "/");
const SELF_URL = Deno.env.get("SUPABASE_URL")! + "/functions/v1/newsletter";
const ASSET = "https://adminmrobo.github.io/ahnboat_ontology_feed/assets/char/";

const ALLOWED_ORIGINS = [
  "https://adminmrobo.github.io",
  "https://ahnboat.xyz",
  "https://www.ahnboat.xyz",
  "http://localhost:8000",
];
const RACK_RE = /^C0[1-9]$/;          // 연구실 운영(C10)은 받지 않는다
const MID_RE = /^C0[1-9]-(?:[A-Z]\d{1,2}|X[0-9A-F]{6})$/;  // 'C03-M2', 'C05-O6', 'C09-X1A2B3C'
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const RESEND_GAP_MIN = 10;            // 같은 주소로 확인 메일은 10분에 한 번만

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "content-type": "application/json; charset=utf-8" },
  });
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });

function cleanList(v: unknown, re: RegExp): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x) => typeof x === "string" && re.test(x)))].slice(0, 80) as string[];
}
function maskEmail(e: string): string {
  const [u, d] = e.split("@");
  return (u.length <= 2 ? u[0] + "*" : u.slice(0, 2) + "*".repeat(Math.min(u.length - 2, 6))) + "@" + d;
}
const isUuid = (s: string | null) => !!s && /^[0-9a-f-]{36}$/i.test(s);

async function sendMail(to: string, subject: string, html: string, text: string) {
  if (!RESEND_KEY) throw new Error("RESEND_API_KEY 없음");
  const r = await fetch((Deno.env.get("RESEND_API_BASE") ?? "https://api.resend.com") + "/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, html, text }),
  });
  if (!r.ok) throw new Error("Resend " + r.status + " " + (await r.text()));
}

// 확인 메일 — 하루가 보낸다. 흰 바탕, 픽셀 캐릭터.
function confirmMail(link: string, manage: string, already: boolean) {
  const line = already
    ? "이미 구독 중인 주소예요. 고른 분야를 바꾸시려면 아래 버튼을 눌러 주세요."
    : "구독 신청을 받았어요. 아래 버튼을 한 번 눌러 주시면 이번 주 토요일부터 새 콘텐츠 소식을 보내 드려요.";
  const btnText = already ? "구독 설정 열기" : "구독 확인하기";
  const href = already ? manage : link;
  const html = `<!doctype html><html lang="ko"><body style="margin:0;background:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1f2937;">
<tr><td style="padding-bottom:8px;font-size:12px;letter-spacing:.08em;color:#6b7280;">AHNBOAT LAB · 새 콘텐츠 알림</td></tr>
<tr><td><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td valign="top" width="88"><img src="${ASSET}asst_smile.webp" width="80" height="80" alt="조수 하루" style="display:block;image-rendering:pixelated;"></td>
<td valign="middle" style="padding-left:12px;"><div style="border:2px solid #1f2937;border-radius:10px;padding:12px 14px;font-size:15px;line-height:1.6;">
<b>조수 하루</b><br>${line}</div></td></tr></table></td></tr>
<tr><td align="center" style="padding:24px 0;"><a href="${href}" style="display:inline-block;background:#1f2937;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-size:15px;font-weight:bold;">${btnText}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:#6b7280;">직접 신청하지 않으셨다면 이 메일은 무시하셔도 돼요. 버튼을 누르지 않으면 구독되지 않고, 신청 기록은 7일 뒤 지워져요.<br>
ahnboat lab · (주)M-Robo · 안상선</td></tr>
</table></td></tr></table></body></html>`;
  const text = `[ahnboat lab] 조수 하루예요.\n${line}\n${href}\n\n직접 신청하지 않으셨다면 무시하셔도 돼요. 신청 기록은 7일 뒤 지워져요.`;
  return { html, text, subject: already ? "[ahnboat lab] 구독 설정 링크예요" : "[ahnboat lab] 구독 확인을 한 번만 눌러 주세요" };
}

async function handleSubscribe(req: Request, b: Record<string, unknown>) {
  if (typeof b.hp === "string" && b.hp.length) return json(req, { ok: true }); // 자동 등록 봇
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return json(req, { ok: false, error: "email" }, 400);
  if (b.consent !== true) return json(req, { ok: false, error: "consent" }, 400);
  const racks = cleanList(b.racks, RACK_RE), mids = cleanList(b.mids, MID_RE);
  if (!racks.length && !mids.length) return json(req, { ok: false, error: "topics" }, 400);

  const { data: ex } = await db.from("subscribers").select("*").eq("email", email).maybeSingle();
  const now = new Date();
  if (ex?.confirm_sent_at && now.getTime() - new Date(ex.confirm_sent_at).getTime() < RESEND_GAP_MIN * 60e3) {
    return json(req, { ok: true }); // 같은 결과를 돌려준다(주소가 등록됐는지 드러내지 않음)
  }
  let row = ex;
  if (!ex) {
    const ins = await db.from("subscribers").insert({
      email, racks, mids, consent_at: now.toISOString(), confirm_sent_at: now.toISOString(),
    }).select().single();
    if (ins.error) return json(req, { ok: false, error: "db" }, 500);
    row = ins.data;
  } else {
    // 대기 중이면 새로 고른 분야로 덮어쓰고, 구독 중이면 분야는 건드리지 않는다(설정 링크만 다시 보냄)
    const patch: Record<string, unknown> = { confirm_sent_at: now.toISOString() };
    if (ex.status === "pending") Object.assign(patch, { racks, mids, consent_at: now.toISOString() });
    await db.from("subscribers").update(patch).eq("id", ex.id);
  }
  const link = `${SELF_URL}?action=confirm&token=${row.token}`;
  const manage = `${PAGE_URL}?token=${row.token}`;
  const m = confirmMail(link, manage, row.status === "active");
  try { await sendMail(email, m.subject, m.html, m.text); }
  catch (e) { console.error(e); return json(req, { ok: false, error: "mail" }, 502); }
  return json(req, { ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  if (req.method === "POST") {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) body = await req.json().catch(() => ({}));
  }
  const action = String(body.action ?? url.searchParams.get("action") ?? "");
  const token = String(body.token ?? url.searchParams.get("token") ?? "");

  try {
    if (action === "subscribe" && req.method === "POST") return await handleSubscribe(req, body);

    if (action === "confirm") {
      if (!isUuid(token)) return redirect(`${PAGE_URL}?done=invalid`);
      const { data } = await db.from("subscribers")
        .update({ status: "active", confirmed_at: new Date().toISOString() })
        .eq("token", token).select("token").maybeSingle();
      return redirect(data ? `${PAGE_URL}?done=confirmed&token=${token}` : `${PAGE_URL}?done=invalid`);
    }

    if (action === "get") {
      if (!isUuid(token)) return json(req, { ok: false }, 404);
      const { data } = await db.from("subscribers").select("email,racks,mids,status")
        .eq("token", token).maybeSingle();
      if (!data) return json(req, { ok: false }, 404);
      return json(req, { ok: true, email: maskEmail(data.email), racks: data.racks, mids: data.mids, status: data.status });
    }

    if (action === "update" && req.method === "POST") {
      if (!isUuid(token)) return json(req, { ok: false }, 404);
      const racks = cleanList(body.racks, RACK_RE), mids = cleanList(body.mids, MID_RE);
      if (!racks.length && !mids.length) return json(req, { ok: false, error: "topics" }, 400);
      const { data } = await db.from("subscribers").update({ racks, mids })
        .eq("token", token).select("token").maybeSingle();
      return json(req, { ok: !!data }, data ? 200 : 404);
    }

    if (action === "unsubscribe") {
      // 수신거부하면 이메일 기록을 바로 지운다(보관하지 않음).
      if (isUuid(token)) await db.from("subscribers").delete().eq("token", token);
      // 메일 프로그램의 '한 번에 수신거부'(List-Unsubscribe-Post)는 POST로 온다
      if (req.method === "POST") return json(req, { ok: true });
      return redirect(`${PAGE_URL}?done=unsubscribed`);
    }

    return json(req, { ok: false, error: "action" }, 400);
  } catch (e) {
    console.error(e);
    return json(req, { ok: false, error: "server" }, 500);
  }
});
