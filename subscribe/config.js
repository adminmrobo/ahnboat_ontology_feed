// 구독 페이지 설정 — Supabase에 서버 함수를 배포한 뒤 FUNCTION_URL만 채운다.
// 예: "https://abcdefghijkl.supabase.co/functions/v1/newsletter"
// 비어 있으면 페이지는 '준비 중'으로 열리고 신청 단추가 잠긴다(RSS 안내는 그대로 보인다).
window.NEWSLETTER = {
  FUNCTION_URL: "",
  SEND_DAY: "매주 토요일 아침",
};
