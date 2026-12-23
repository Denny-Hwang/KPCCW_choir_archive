import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../../worker/index'

const ASSETS = { fetch: async () => new Response('app') }

afterEach(() => vi.unstubAllGlobals())

describe('Cloudflare 매일 배포', () => {
  it('Deploy Hook에 POST 한 번을 보낸다', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    await worker.scheduled(null, { ASSETS, DEPLOY_HOOK_URL: 'https://hook.example/abc' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('https://hook.example/abc', { method: 'POST' })
  })

  it('비밀값이 없으면 아무 데도 보내지 않는다', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await worker.scheduled(null, { ASSETS })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('거절되면 실패로 남기되 주소는 드러내지 않는다', async () => {
    vi.stubGlobal('fetch', async () => new Response('no', { status: 404 }))
    const run = worker.scheduled(null, { ASSETS, DEPLOY_HOOK_URL: 'https://hook.example/abc' })
    await expect(run).rejects.toThrow('매일 배포 요청 실패 (404)')
    await expect(run).rejects.not.toThrow('hook.example')
  })
})
