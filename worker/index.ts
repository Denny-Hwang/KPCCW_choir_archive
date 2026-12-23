/**
 * Cloudflare Workers 쪽 코드. 화면은 전부 dist/의 정적 파일이고, 여기서 하는 일은 하나다:
 * 매일 아침 다시 배포해 카톡 미리보기를 그날의 다음 찬양으로 바꾸는 것 (scripts/og-tags.ts).
 *
 * GitHub Actions의 예약 배포를 쓰지 않는 이유는 docs/CLOUDFLARE.md에 있다.
 */
interface Env {
  /** wrangler.jsonc의 assets.binding */
  ASSETS: { fetch(request: Request): Promise<Response> }
  /**
   * Workers Builds의 Deploy Hook 주소. 아는 사람은 누구나 배포를 돌릴 수 있으므로 비밀값으로만 둔다.
   * 저장소에 적지 않는다. 없으면 매일 배포만 쉬고 앱은 그대로 열린다.
   */
  DEPLOY_HOOK_URL?: string
}

export default {
  // 있는 파일은 Worker를 거치지 않고 바로 나간다. 여기 오는 것은 없는 경로뿐이다.
  fetch(request: Request, env: Env): Promise<Response> {
    return env.ASSETS.fetch(request)
  },

  async scheduled(_controller: unknown, env: Env): Promise<void> {
    if (!env.DEPLOY_HOOK_URL) {
      console.log(JSON.stringify({ event: 'daily-deploy', result: 'skipped', reason: 'DEPLOY_HOOK_URL 없음' }))
      return
    }
    const res = await fetch(env.DEPLOY_HOOK_URL, { method: 'POST' })
    // 던져야 Cloudflare 기록에 실패로 남는다. 주소는 비밀값이라 메시지에 넣지 않는다.
    if (!res.ok) throw new Error(`매일 배포 요청 실패 (${res.status})`)
    console.log(JSON.stringify({ event: 'daily-deploy', result: 'requested' }))
  },
}
