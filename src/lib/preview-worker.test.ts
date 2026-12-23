import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../../worker/index'
import { previewOf, refreshPreview } from '../../worker/preview'
import { ogText, todayIn } from './og'
import { parsePayload } from './schema'
import type { RawPayload } from './types'

const HTML =
  '<meta name="description" content="기본" /><meta property="og:title" content="기본 제목" /><meta property="og:description" content="기본 설명" />'
const NOW = new Date('2026-08-15T18:00:00Z')

const fixture = JSON.parse(readFileSync('fixtures/sample-payload.json', 'utf8')) as RawPayload
const json = JSON.stringify(fixture)
const bytes = (text: string) => new TextEncoder().encode(text)

function setup(stored: string | null = null) {
  const kv = new Map<string, string>(stored ? [['og', stored]] : [])
  const assets = vi.fn(async (_request: Request) => new Response(HTML, { headers: { etag: '"file"', 'content-type': 'text/html' } }))
  const env = {
    ASSETS: { fetch: assets },
    PREVIEW: {
      get: vi.fn(async (key: string) => kv.get(key) ?? null),
      put: vi.fn(async (key: string, value: string, _options: { expirationTtl: number }) => void kv.set(key, value)),
      delete: vi.fn(async (key: string) => void kv.delete(key)),
    },
  }
  return { env, kv, assets }
}

function get(headers: Record<string, string>, path = '/') {
  return new Request(`https://app.example${path}`, { headers })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('previewOf', () => {
  it('응답을 다 해석한 것과 같은 문구를 만든다', () => {
    for (const now of [NOW, new Date('2025-12-20T20:00:00Z'), new Date('2026-04-02T05:00:00Z')]) {
      const data = parsePayload(fixture)
      const whole = ogText(data, todayIn(data.config.시간대, now))
      expect(whole).not.toBeNull()
      expect(previewOf(bytes(json), now)).toEqual(whole)
    }
  })

  it('값에 괄호나 시트 이름이 들어 있어도 읽는다', () => {
    const tricky = (비고: string) =>
      JSON.stringify({
        songs: [{ 표시명: '새 노래 (중1-1)', 제목: '새 "노래"', 비고 }],
        services: [{ 찬양일: '2026-08-23', 곡1: '새 노래 (중1-1)', 메모: '"services":[ }] 끝' }],
        rehearsals: [],
        config: [{ 키: '앱_제목', 값: '성가대' }],
      })
    const description = '파트별 연습 영상 · 성가대'
    expect(previewOf(bytes(tricky('')), NOW)).toEqual({ title: '8월 23일 찬양 — 새 "노래"', description })
    // 곡 행을 못 읽으면 표시명에서 제목을 뽑는다.
    expect(previewOf(bytes(tricky('}],')), NOW)).toEqual({ title: '8월 23일 찬양 — 새 노래', description })
  })

  it('오늘은 응답에 적힌 시트 시간대의 날짜로 본다', () => {
    const at = (updatedAt: string) => previewOf(bytes(JSON.stringify({ ...fixture, updatedAt })), new Date('2030-01-01T00:00:00Z'))
    expect(at('2026-08-23T23:30:00-07:00')?.title).toContain('8월 23일')
    expect(at('2026-08-24T00:10:00-07:00')?.title).toContain('9월 13일')
  })

  it('다가오는 찬양이 없으면 null, 오류 응답이면 던진다', () => {
    expect(previewOf(bytes(json), new Date('2030-01-01T00:00:00Z'))).toBeNull()
    expect(previewOf(bytes('{"services":[]}'), NOW)).toBeNull()
    expect(() => previewOf(bytes('{"error":"시트 없음"}'), NOW)).toThrow('services')
    expect(() => previewOf(bytes('<html>로그인</html>'), NOW)).toThrow('services')
    expect(() => previewOf(bytes('{"services":[{"찬양일":"2026-08-23"}'), NOW)).toThrow('끊겼습니다')
  })
})

describe('refreshPreview', () => {
  it('문구를 하루짜리로 담는다', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => new Response(json))
    const { env, kv } = setup()
    await refreshPreview(env, NOW)
    expect(JSON.parse(kv.get('og')!)).toEqual(previewOf(bytes(json), NOW))
    expect(env.PREVIEW.put.mock.calls[0][2]).toEqual({ expirationTtl: 86_400 })
  })

  it('다가오는 찬양이 없으면 지난 문구를 지운다', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => new Response(json))
    const { env, kv } = setup('{"title":"지난 찬양","description":""}')
    await refreshPreview(env, new Date('2030-01-01T00:00:00Z'))
    expect(kv.size).toBe(0)
  })

  it('시트를 못 읽으면 실패로 남기고 담아 둔 문구는 건드리지 않는다', async () => {
    vi.stubGlobal('fetch', async () => new Response('no', { status: 500 }))
    const { env, kv } = setup('{"title":"담아 둔 것","description":""}')
    await expect(refreshPreview(env, NOW)).rejects.toThrow('시트 응답 500')
    expect(kv.get('og')).toContain('담아 둔 것')
  })
})

describe('첫 화면', () => {
  const stored = JSON.stringify({ title: '8월 23일 찬양 — 주만이 내 반석', description: '파트별 연습 영상' })
  const KAKAO = { 'user-agent': 'facebookexternalhit/1.1; kakaotalk-scrap/1.0; +https://devtalk.kakao.com/', range: 'bytes=0-100' }

  it('카톡 미리보기 로봇에게는 다음 찬양을 싣는다', async () => {
    const { env, assets } = setup(stored)
    const res = await worker.fetch(get(KAKAO), env)
    expect(await res.text()).toContain('og:title" content="8월 23일 찬양 — 주만이 내 반석"')
    expect(res.headers.get('etag')).toBeNull()
    expect(res.headers.get('content-type')).toBe('text/html')
    expect(assets.mock.calls[0][0].headers.get('range')).toBeNull()
  })

  it('앱을 여는 사람에게는 저장소를 보지 않고 파일을 그대로 준다', async () => {
    const { env, assets } = setup(stored)
    const request = get({ 'user-agent': 'Mozilla/5.0 (iPhone) KAKAOTALK 25.1', 'sec-fetch-mode': 'navigate' })
    expect(await (await worker.fetch(request, env)).text()).toBe(HTML)
    expect(assets).toHaveBeenCalledWith(request)
    expect(env.PREVIEW.get).not.toHaveBeenCalled()
  })

  it('문구가 없거나 저장소가 고장 나도 기본 화면을 준다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const empty = setup()
    expect(await (await worker.fetch(get(KAKAO), empty.env)).text()).toBe(HTML)
    const broken = setup('깨진 값')
    expect(await (await worker.fetch(get(KAKAO), broken.env)).text()).toBe(HTML)
    const down = setup()
    down.env.PREVIEW.get.mockRejectedValue(new Error('KV 장애'))
    expect(await (await worker.fetch(get(KAKAO), down.env)).text()).toBe(HTML)
  })
})
