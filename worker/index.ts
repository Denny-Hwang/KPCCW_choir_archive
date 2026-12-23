/**
 * Cloudflare Workers 쪽 코드. 화면은 전부 dist/의 정적 파일이고, 여기서 하는 일은 하나다:
 * 카톡 링크 미리보기에 다음 찬양을 싣는 것 (worker/preview.ts).
 *
 * 다시 배포하지 않고 하는 이유는 docs/CLOUDFLARE.md에 있다.
 */
import { refreshPreview, withPreview, type Env } from './preview'

export default {
  // wrangler.jsonc의 run_worker_first 때문에 첫 화면("/")이 여기로 온다. 다른 파일은 오지 않는다.
  fetch(request: Request, env: Env): Promise<Response> {
    return withPreview(request, env)
  },

  scheduled(_controller: unknown, env: Env): Promise<void> {
    return refreshPreview(env)
  },
}
