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
import { parsePayload } from '../src/lib/schema'
import type { RawPayload, RawRow } from '../src/lib/types'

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

/**
 * 응답 글자에서 한 시트의 행만 읽는다.
 *
 * 응답은 1MB쯤이고 거의 다 곡·연습 링크다. 전부 해석하면 무료 플랜의 CPU 한도(10ms)에 닿는다.
 * JSON 문자열 안의 따옴표는 늘 \" 라서 `"키":[`는 값 속에 나타날 수 없다.
 */
function rowsOf(json: string, key: string): RawRow[] | null {
  const marker = `"${key}":[`
  const at = json.indexOf(marker)
  if (at === -1) return null
  const from = at + marker.length - 1
  if (json[from + 1] === ']') return []
  // 값에 "}]"가 들어 있으면 거기서는 해석이 안 되므로 다음 것으로 넘어간다.
  for (let end = json.indexOf('}]', from); end !== -1; end = json.indexOf('}]', end + 1)) {
    try {
      return JSON.parse(json.slice(from, end + 2)) as RawRow[]
    } catch {
      // 다음 후보로
    }
  }
  return null
}

/** 곡 시트에서 이 표시명의 행 하나. 못 찾으면 null — 제목은 표시명에서 뽑아 쓴다(titleOf). */
function songRow(json: string, 표시명: string): RawRow | null {
  const at = json.indexOf(`"표시명":${JSON.stringify(표시명)}`, Math.max(0, json.indexOf('"songs":[')))
  if (at === -1) return null
  try {
    return JSON.parse(json.slice(json.lastIndexOf('{', at), json.indexOf('}', at) + 1)) as RawRow
  } catch {
    return null
  }
}

/** 시트 응답 → 미리보기 문구. 다가오는 찬양이 없으면 null. 응답이 이상하면 던진다. */
export function previewOf(json: string, now: Date): OgText | null {
  const services = rowsOf(json, 'services')
  if (!services) throw new Error('시트 응답에 services가 없습니다')
  const raw: RawPayload = { services, rehearsals: rowsOf(json, 'rehearsals') ?? [], config: rowsOf(json, 'config') ?? [] }
  const data = parsePayload(raw)
  const today = todayIn(data.config.시간대, now)
  const next = pickFeaturedService(data.services, today)
  const songs = (next?.곡 ?? []).map((name) => songRow(json, name)).filter((r): r is RawRow => !!r)
  return ogText({ ...data, songs: parsePayload({ songs }).songs }, today)
}

export async function refreshPreview(env: Env, now: Date = new Date()): Promise<void> {
  const res = await fetch(DEFAULT_ENDPOINT, { redirect: 'follow', signal: AbortSignal.timeout(60_000) })
  // 던져야 Cloudflare 기록에 실패로 남는다. 담아 둔 문구는 KEEP_SECONDS 동안 그대로 쓴다.
  if (!res.ok) throw new Error(`시트 응답 ${res.status}`)
  const og = previewOf(await res.text(), now)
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
