/**
 * 찬양기록(실황) 썸네일.
 *
 * `src/assets/recordings/`에 넣은 그림 파일의 **이름**이 곧 어느 영상의 것인지다.
 *   382.jpg          교회 게시판 글 (주소의 num=382)
 *   Pf_gt7Q9G6g.jpg  유튜브 영상 ID
 * 목록 파일을 따로 두지 않는다. 그림을 넣고 목록을 안 고치는 실수가 생기기 때문이다.
 *
 * 날짜가 아니라 영상으로 묶는 이유: 찬양일은 시트에서 고쳐질 수 있다(2024-09-24 등).
 */
import { extractVideoId, normalizeLink } from './youtube'

const FILES = import.meta.glob('../assets/recordings/*.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

/** 파일 경로 → `{ 382: url }`. 확장자와 폴더를 뗀 이름이 열쇠다. */
export function indexByName(files: Record<string, string>): Map<string, string> {
  const map = new Map<string, string>()
  for (const [path, url] of Object.entries(files)) {
    const name = path.split('/').pop()?.replace(/\.[^.]+$/, '')
    if (name) map.set(name, url)
  }
  return map
}

const THUMBNAILS = indexByName(FILES)

/** 기록영상 주소 → 그림 파일 이름. 교회 게시판이면 글 번호, 유튜브면 영상 ID. */
export function recordingKey(url: string): string | null {
  const raw = (url ?? '').trim()
  if (!raw) return null
  const videoId = extractVideoId(raw)
  if (videoId) return videoId
  try {
    const { hostname, searchParams } = new URL(raw.startsWith('http') ? raw : `https://${raw}`)
    if (!/(^|\.)kpccw\.org$/.test(hostname)) return null
    const num = searchParams.get('num') ?? ''
    return /^\d+$/.test(num) ? num : null
  } catch {
    return null
  }
}

/**
 * 우리가 고른 장면이 먼저고, 없으면 유튜브가 만든 썸네일이다.
 * 게시판 주소에서는 유튜브 ID를 알 수 없으므로 그림 파일이 없으면 null — 버튼만 보인다.
 */
export function recordingThumbnail(url: string, thumbnails: Map<string, string> = THUMBNAILS): string | null {
  const key = recordingKey(url)
  if (!key) return null
  return thumbnails.get(key) ?? normalizeLink(url).thumbnailUrl
}
