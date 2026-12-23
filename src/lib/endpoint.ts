/**
 * 배포된 Apps Script 읽기 엔드포인트. 앱(api.ts), 빌드 때의 미리보기(scripts/og-tags.ts),
 * Cloudflare Worker(worker/preview.ts), 주간 점검(verify-data.yml)이 모두 이 한 줄을 읽는다.
 *
 * 저장소에 둬도 되는 값이다 (§13.3): 앱을 여는 사람의 브라우저에 어차피 노출되고,
 * services는 참석을 파트별 숫자로만 기록해 개인정보가 없다.
 * 여기 박아 두어야 대원들이 카톡 링크로 열자마자 데이터가 보인다 — 각자 설정할 수 없다.
 */
export const DEFAULT_ENDPOINT =
  'https://script.google.com/macros/s/AKfycbw0mnamF0M6fOE5qryCMneZx48yivldMwz3APG4FquLK3R4zOKlZcG7D0ZPO1eW1v4/exec'
