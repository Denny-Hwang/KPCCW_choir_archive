/**
 * 카톡 링크 미리보기 (Cloudflare).
 *
 * 매시간 시트를 읽어 다음 찬양 문구를 KV에 담아 두고, 첫 화면을 가져가는 것이 미리보기 로봇일 때만
 * 태그를 그 문구로 바꿔 준다. 앱을 여는 사람에게는 정적 파일이 그대로 나간다.
 *
 * 무엇이 실패해도 앱은 열린다 — 미리보기가 기본 문구로 보일 뿐이다.
 */
import { DEFAULT_ENDPOINT } from '../src/lib/endpoint'
import { pickFeaturedService } from '../src/lib/derive'
import { applyOgText, ogText, todayIn, type OgText } from '../src/lib/og'
import { DEFAULT_TIMEZONE, parsePayload } from '../src/lib/schema'
import type { RawRow } from '../src/lib/types'

export interface Env {
  /** wrangler.jsonc의 assets.binding */
  ASSETS: { fetch(request: Request): Promise<Response> }
  /** wrangler.jsonc의 kv_namespaces */
  PREVIEW: {
    get(key: string): Promise<string | null>
    put(key: string, value: string, options: { expirationTtl: number }): Promise<void>
    delete(key: string): Promise<void>
  }
}

const KEY = 'og'
/** 시트를 하루 동안 못 읽으면 지난 문구를 버리고 기본 문구로 돌아간다. */
const KEEP_SECONDS = 86_400

/*
 * 아래는 응답을 바이트인 채로 훑는다. 1MB쯤 되는 응답을 글자로 바꾸거나 통째로 해석하면 그것만으로
 * 무료 플랜의 CPU 한도(실행당 10ms)에 닿는다. 필요한 것은 그중 몇 행뿐이다.
 */
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const code = (char: string) => char.charCodeAt(0)
const [QUOTE, COLON, BACKSLASH] = ['"', ':', '\\'].map(code)
const [ARRAY, ARRAY_END, ROW, ROW_END] = ['[', ']', '{', '}'].map(code)

/** 시트 이름 → 행 배열이 시작하는 자리. 값 속의 따옴표는 늘 \" 라서 `"키":[`로 보이는 값은 없다. */
function sectionsOf(bytes: Uint8Array): Map<string, number> {
  const sections = new Map<string, number>()
  for (let at = bytes.indexOf(ARRAY); at !== -1; at = bytes.indexOf(ARRAY, at + 1)) {
    if (bytes[at - 1] !== COLON || bytes[at - 2] !== QUOTE || bytes[at - 3] === BACKSLASH) continue
    sections.set(decoder.decode(bytes.subarray(bytes.lastIndexOf(QUOTE, at - 3) + 1, at - 2)), at)
  }
  return sections
}

/** 이 자리에서 시작하는 시트의 행들. */
function rowsAt(bytes: Uint8Array, from: number | undefined): RawRow[] {
  if (from === undefined) return []
  for (let end = bytes.indexOf(ARRAY_END, from); end !== -1; end = bytes.indexOf(ARRAY_END, end + 1)) {
    if (end !== from + 1 && bytes[end - 1] !== ROW_END) continue
    try {
      return JSON.parse(decoder.decode(bytes.subarray(from, end + 1))) as RawRow[]
    } catch {
      // 값 속에 있던 "}]"다. 다음 것으로 넘어간다.
    }
  }
  // 빈 시트로 보면 담아 둔 문구를 지우게 된다.
  throw new Error('시트 응답이 중간에 끊겼습니다')
}

/** 곡 시트에서 이 표시명의 행 하나. 못 찾으면 null — 제목은 표시명에서 뽑아 쓴다(titleOf). */
function songRow(bytes: Uint8Array, from: number | undefined, 표시명: string): RawRow | null {
  const at = from === undefined ? -1 : find(bytes, encoder.encode(`"표시명":${JSON.stringify(표시명)}`), from)
  if (at === -1) return null
  try {
    return JSON.parse(decoder.decode(bytes.subarray(bytes.lastIndexOf(ROW, at), bytes.indexOf(ROW_END, at) + 1))) as RawRow
  } catch {
    return null
  }
}

/** 바이트에서 바이트를 찾는다 (Boyer–Moore–Horspool). 찾는 것이 길어 대부분을 건너뛴다. 없으면 -1. */
function find(bytes: Uint8Array, needle: Uint8Array, from: number): number {
  const last = needle.length - 1
  const skip = new Uint16Array(256).fill(needle.length)
  for (let i = 0; i < last; i++) skip[needle[i]] = last - i
  for (let at = from; at + last < bytes.length; at += skip[bytes[at + last]]) {
    let i = last
    while (i >= 0 && bytes[at + i] === needle[i]) i--
    if (i < 0) return at
  }
  return -1
}

/**
 * 시트 시간대의 오늘. 응답의 updatedAt이 이미 그 시간대로 적혀 있어 앞 열 글자를 쓴다.
 * 시간대 계산(Intl)은 첫 호출이 무거워 그 표기가 없을 때만 한다.
 */
function todayOf(bytes: Uint8Array, now: Date): string {
  const head = decoder.decode(bytes.subarray(0, 100))
  return head.match(/"updatedAt":"(\d{4}-\d{2}-\d{2})T[^"]*[+-]\d{2}:\d{2}"/)?.[1] ?? todayIn(DEFAULT_TIMEZONE, now)
}

/** 시트 응답 → 미리보기 문구. 다가오는 찬양이 없으면 null. 응답이 이상하면 던진다. */
export function previewOf(bytes: Uint8Array, now: Date): OgText | null {
  const sections = sectionsOf(bytes)
  if (!sections.has('services')) throw new Error('시트 응답에 services가 없습니다')
  const services = rowsAt(bytes, sections.get('services'))
  const today = todayOf(bytes, now)
  const next = pickFeaturedService(parsePayload({ services }).services, today)
  if (!next || next.찬양일 < today) return null
  const songs = next.곡.map((name) => songRow(bytes, sections.get('songs'), name)).filter((r): r is RawRow => !!r)
  const rehearsals = rowsAt(bytes, sections.get('rehearsals'))
  // 문구에 쓰는 설정은 앱 제목뿐이다. 시간대까지 넘기면 Intl이 돈다.
  const config = rowsAt(bytes, sections.get('config')).filter((row) => row['키'] === '앱_제목')
  return ogText(parsePayload({ services, songs, rehearsals, config }), today)
}

export async function refreshPreview(env: Env, now: Date = new Date()): Promise<void> {
  const res = await fetch(DEFAULT_ENDPOINT, { redirect: 'follow', signal: AbortSignal.timeout(60_000) })
  // 던져야 Cloudflare 기록에 실패로 남는다. 담아 둔 문구는 KEEP_SECONDS 동안 그대로 쓴다.
  if (!res.ok) throw new Error(`시트 응답 ${res.status}`)
  const og = previewOf(new Uint8Array(await res.arrayBuffer()), now)
  if (og) await env.PREVIEW.put(KEY, JSON.stringify(og), { expirationTtl: KEEP_SECONDS })
  else await env.PREVIEW.delete(KEY)
  console.log(JSON.stringify({ event: 'preview', result: og ? 'stored' : 'empty', title: og?.title }))
}

/**
 * 미리보기 로봇인가. 요즘 브라우저는 주소를 열 때 Sec-Fetch-Mode를 붙이고, 로봇은 대개 붙이지 않는다.
 * 헤더가 없는 옛 휴대폰은 로봇으로 보이지만, 문구가 바뀐 같은 화면을 받을 뿐이라 앱은 똑같이 열린다.
 */
function isPreviewBot(request: Request): boolean {
  if (/kakaotalk-scrap|facebookexternalhit|bot\b/i.test(request.headers.get('user-agent') ?? '')) return true
  return request.headers.get('sec-fetch-mode') === null
}

export async function withPreview(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET' || new URL(request.url).pathname !== '/' || !isPreviewBot(request)) {
    return env.ASSETS.fetch(request)
  }
  try {
    const stored = await env.PREVIEW.get(KEY)
    if (stored) {
      // 로봇이 보낸 Range·If-None-Match를 넘기면 조각이나 304가 와서 태그를 바꿀 수 없다.
      const page = await env.ASSETS.fetch(new Request(request.url))
      if (page.status === 200) {
        const html = applyOgText(await page.text(), JSON.parse(stored) as OgText)
        const headers = new Headers(page.headers)
        // 내용이 바뀌었으니 원래 파일의 표식을 남기지 않는다.
        headers.delete('etag')
        headers.delete('content-length')
        return new Response(html, { headers })
      }
    }
  } catch (e) {
    console.error(JSON.stringify({ event: 'preview', result: 'failed', error: e instanceof Error ? e.message : String(e) }))
  }
  return env.ASSETS.fetch(request)
}
