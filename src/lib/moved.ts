/**
 * 앱 주소가 바뀌었을 때 옛 주소에서 새 주소로 안내하는 링크 (docs/CLOUDFLARE.md).
 *
 * 옛 주소(GitHub Pages) 빌드에만 VITE_MOVED_TO가 들어간다. 비어 있으면 안내가 없다.
 * 보던 화면(# 뒤)을 그대로 이어 준다 — 카톡에 공유된 곡 링크를 눌러 온 사람이 홈부터 다시 찾지 않게.
 */
export function movedLink(movedTo: string | undefined, currentOrigin: string, route: string): string | null {
  const raw = movedTo?.trim()
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    // 변수를 잘못 적었다고 앱이 멈추면 안 된다. 안내만 빠진다.
    return null
  }
  if (url.protocol !== 'https:') return null
  // 새 주소의 빌드에 실수로 값이 들어가도 자기 자신으로 보내지 않는다.
  if (url.origin === currentOrigin) return null
  const base = (url.origin + url.pathname).replace(/\/*$/, '/')
  return `${base}#${route.startsWith('/') ? route : `/${route}`}`
}
