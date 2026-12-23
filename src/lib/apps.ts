/**
 * 홈의 "성가대 앱" 섹션에 거는 다른 앱들.
 * 앱이 늘거나 주소가 바뀌면 이 목록만 고친다. 적은 순서대로 보인다.
 */
export interface ChoirApp {
  이름: string
  주소: string
  설명: string
  /** 이름 옆에 작게 붙는 말. 폰에서 열었다가 헛걸음하지 않게 할 때 쓴다. */
  표시?: string
  아이콘: 'piano' | 'score'
}

export const CHOIR_APPS: ChoirApp[] = [
  {
    이름: '첫음',
    주소: 'https://first-note.sungjoo420.workers.dev/',
    설명: '파트별 첫 음을 듣고, 내 소리가 맞는지 마이크로 볼 수 있습니다.',
    아이콘: 'piano',
  },
  {
    이름: 'Music Note',
    주소: 'https://score-extractor.sungjoo420.workers.dev/',
    // 유튜브 링크로 바로 뽑으려면 PC에 도우미를 깔아야 한다. 링크만 넣으면 되는 것처럼 적지 않는다.
    설명: '악보가 나오는 영상 파일을 올리면 악보만 뽑아 PDF나 PNG로 만듭니다.',
    표시: 'PC 권장',
    아이콘: 'score',
  },
]
