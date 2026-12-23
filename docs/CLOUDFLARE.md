# 앱을 Cloudflare로 옮기고 저장소를 비공개로 바꾸기

무료 플랜에서는 저장소를 private으로 바꾸는 순간 GitHub Pages가 내려간다. 그래서
**새 주소에서 앱이 열리는 것을 확인한 뒤에** 비공개로 바꾼다. 1~4단계 동안 옛 주소는 그대로 열린다.

## 순서

### 1. Cloudflare에 저장소 연결 — 한 번만

`wrangler.jsonc`가 `main`에 있어야 한다. 토큰을 만들거나 GitHub에 비밀값을 넣을 필요는 없다.

1. Cloudflare 대시보드 > **Workers & Pages** > **Create application** > **GitHub**에서 이 저장소를 고른다.
   처음이면 Cloudflare GitHub 앱을 설치하라고 나온다. **Only select repositories**로 필요한 저장소만 준다.
2. 이렇게 적고 **Save and Deploy**를 누른다.

   | 칸 | 값 |
   |---|---|
   | 이름 | `kpccw-choir` (`wrangler.jsonc`의 `name`과 같아야 한다) |
   | 브랜치 | `main` |
   | Build command | `npm run build:cf` |
   | Deploy command | `npx --yes wrangler@4 deploy` |

3. `https://kpccw-choir.<계정 서브도메인>.workers.dev/`가 열리는지 본다.

이제 `main`에 푸시할 때마다 테스트 → 빌드 → 배포가 돈다. 테스트가 깨지면 배포하지 않는다.

### 2. 카톡 미리보기 — 따로 할 일 없음

배포하면 저절로 켜진다. Worker가 매시간 시트를 읽어 다음 찬양 문구를 담아 두고, 카톡이 미리보기를 가져갈 때
그 문구로 바꿔 준다(`worker/preview.ts`). 비밀값은 필요 없다.

문구를 담는 곳은 KV 네임스페이스 `kpccw-choir-preview`이고 id가 `wrangler.jsonc`에 있다. 다른 계정에 새로 올린다면
`npx wrangler@4 kv namespace create kpccw-choir-preview`로 만들고 id를 바꾼다.

확인: Worker의 **Observability**에 매시간 `"event":"preview","result":"stored"`가 남으면 된다.

### 3. 새 주소 확인

- [ ] 홈·아카이브·곡·서가·선곡이 열리고 곡 자료가 보인다 (아이폰, 안드로이드, 카톡 안에서)
- [ ] 카톡에 새 주소를 보내 미리보기가 뜬다
- [ ] 총무·지휘자 기기에서 편집 키와 이름을 다시 넣고 `다음 찬양으로`가 된다

### 4. 옛 주소에서 새 주소 안내

1. GitHub 저장소 > Settings > Secrets and variables > Actions > **Variables**에 `MOVED_TO`를 새 주소로 넣는다.
2. Actions > **Deploy to GitHub Pages** > **Run workflow**. (두면 다음 매일 배포 때 반영된다.)
3. 옛 주소 위쪽에 "앱 주소가 바뀌었어요"와 `새 주소로 열기`가 뜬다. 보던 화면 그대로 넘어간다.
4. 시트 `config`의 `앱주소`를 새 주소로 바꾼다 (주간 점검 메일의 링크).
5. 카톡방에 새 주소를 공지하고 한두 주 둔다. 비공개로 바꾸면 이 안내도 함께 사라진다.

### 5. 저장소를 비공개로

1. Settings > General > Danger Zone > **Change visibility**. 별표와 구독자 기록은 지워진다.
2. 새 주소가 계속 열리는지, 코드를 고쳐 푸시했을 때 Cloudflare 배포가 도는지 본다.
3. 코드 정리: `deploy.yml` 삭제, `verify-data.yml`에 `deploy.yml`을 다시 켜는 줄이 있으면 함께 삭제,
   README의 앱 링크, `apps-script/Setup.gs`와 `docs/CONFIG-PASTE.md`의 `앱주소` 기본값을 새 주소로.

**되돌리기:** 다시 public으로 바꾸고 `Deploy to GitHub Pages`를 손으로 돌리면 옛 주소가 살아난다.

## 주소가 바뀌면 기기에서 달라지는 것

브라우저는 저장한 내용을 주소별로 따로 둔다. 새 주소는 빈 상태로 시작한다.

| 저장된 것 | 새 주소에서 |
|---|---|
| 마지막으로 받은 자료 | 한 번 열면 다시 받는다 |
| 편집 키 · 편집자 이름 | 총무·지휘자가 한 번 더 넣는다. 안내 링크에 키를 실어 보내지 않는다 — 주소는 기록에 남는다 |
| 이 기기에서 공지를 복사한 표시 | 사라진다. 준비 상태 화면의 지난 표시일 뿐이다 |
| 홈 화면 아이콘 | 옛 주소를 연다. 새 주소에서 다시 추가하고 옛것을 지운다 |

## 왜 이렇게 했나

- **배포를 GitHub Actions에 맡기지 않는다.** 공개 저장소의 Actions는 무료지만, 비공개 저장소는
  매달 포함된 사용량과 계정의 결제 상태에 걸린다. 거기서 막히면 앱 수정도 카톡 미리보기도 함께 멈춘다.
  Workers Builds는 GitHub Actions와 별개로 돌고, 무료 플랜이 한 달 3,000분이다. 이 앱은 한 번에 1~2분쯤이다.
- **미리보기 때문에 다시 배포하지 않는다.** 매일 Deploy Hook을 부르는 방법은 아는 사람은 누구나 배포를 돌릴 수 있는
  주소를 비밀값으로 넣고 지켜야 한다. 지금 방식은 앱이 쓰는 공개 읽기 주소만 쓴다. 하루가 아니라 한 시간 안에 바뀌고,
  60일 동안 변경이 없으면 예약이 꺼지는 GitHub의 규칙에도 걸리지 않는다.
- **시트 읽기와 미리보기 응답을 나눈다.** 요청마다 시트를 읽으면 10초쯤 걸려 카톡이 기다리지 못한다.
  무료 플랜의 CPU 한도(실행당 10ms)도 있어, 1MB쯤 되는 응답에서 다음 찬양에 필요한 행만 골라 해석한다.
- **앱을 여는 사람의 화면은 바꾸지 않는다.** 첫 화면(`/`)만 Worker를 거치고, 사람이면 저장소도 읽지 않고 파일을 그대로 준다.
  시트를 못 읽거나 저장소가 고장 나면 미리보기가 기본 문구로 보일 뿐이다. 하루 넘게 못 읽으면 지난 문구를 버린다.
- **한도.** 첫 화면을 여는 요청은 하루 100,000번까지 무료고, 넘으면 다음 날까지 첫 화면이 열리지 않는다.
  다른 정적 파일은 무제한이다. Cron은 무료 플랜에서 계정당 5개까지다.
- **비공개로 바꿔도 앱은 공개다.** 주소를 아는 사람은 누구나 열 수 있고, 앱에 실린 사진과 시트 응답도 볼 수 있다.
  가려지는 것은 코드와 기록이다.
- **비공개로 바꾼 뒤의 CI와 `시트 데이터 점검`은 GitHub Actions에 남는다.** Actions를 쓸 수 없으면 둘은 멈춘다.
  배포 전 테스트는 `build:cf`가 하고, 시트 점검은 Apps Script의 주간 점검 메일이 따로 돈다.

## 손으로 배포하기

연결 없이 컴퓨터에서 올릴 때 쓴다. Node 22.19 이상과 Cloudflare 로그인이 필요하다.

```bash
npm ci
npm run deploy:cf
```
