import { describe, expect, it } from 'vitest'
import { indexByName, recordingKey, recordingThumbnail } from './recording'

const BOARD =
  'https://www.kpccw.org/main/sub.html?page=1&num=382&pageCode=18&category=&srcYear=&keyfield=&key=&Mode=view&vodType=7'

describe('찬양기록 썸네일', () => {
  it('교회 게시판은 글 번호로, 유튜브는 영상 ID로 찾는다', () => {
    expect(recordingKey(BOARD)).toBe('382')
    expect(recordingKey('https://www.kpccw.org/main/sub.html?num=382&pageCode=18&Mode=view&vodType=7')).toBe('382')
    expect(recordingKey('https://youtu.be/Pf_gt7Q9G6g?t=3')).toBe('Pf_gt7Q9G6g')
  })

  it('글 번호가 없거나 다른 사이트면 찾지 않는다', () => {
    expect(recordingKey('')).toBeNull()
    expect(recordingKey('https://www.kpccw.org/main/sub.html?pageCode=18&vodType=7')).toBeNull()
    expect(recordingKey('https://example.com/?num=382')).toBeNull()
    expect(recordingKey('https://notkpccw.org/?num=382')).toBeNull()
  })

  it('파일 이름에서 폴더와 확장자를 뗀다', () => {
    const map = indexByName({ '../assets/recordings/382.jpg': '/a.jpg', '../assets/recordings/Pf_gt7Q9G6g.webp': '/b.webp' })
    expect([...map]).toEqual([
      ['382', '/a.jpg'],
      ['Pf_gt7Q9G6g', '/b.webp'],
    ])
  })

  it('고른 장면이 없으면 유튜브 썸네일, 게시판이면 없음', () => {
    const none = new Map<string, string>()
    expect(recordingThumbnail('https://youtu.be/Pf_gt7Q9G6g', none)).toContain('Pf_gt7Q9G6g')
    expect(recordingThumbnail(BOARD, none)).toBeNull()
    expect(recordingThumbnail('https://youtu.be/Pf_gt7Q9G6g', new Map([['Pf_gt7Q9G6g', '/mine.jpg']]))).toBe('/mine.jpg')
  })

  it('저장소에 넣어 둔 장면이 실제로 잡힌다', () => {
    expect(recordingThumbnail(BOARD)).toBeTruthy()
  })
})
