import { describe, expect, it } from 'vitest'
import { movedLink } from './moved'

const OLD = 'https://old.example'

describe('movedLink — 옛 주소에서 새 주소로', () => {
  it('값이 없으면 안내하지 않는다', () => {
    expect(movedLink(undefined, OLD, '/')).toBeNull()
    expect(movedLink('  ', OLD, '/')).toBeNull()
  })

  it('보던 화면을 이어 준다', () => {
    expect(movedLink('https://new.example', OLD, '/song/41-12')).toBe('https://new.example/#/song/41-12')
    expect(movedLink('https://new.example/', OLD, '/')).toBe('https://new.example/#/')
    expect(movedLink('https://new.example/choir', OLD, '/archive/2026-10')).toBe('https://new.example/choir/#/archive/2026-10')
  })

  it('주소를 잘못 적어도 멈추지 않고 안내만 뺀다', () => {
    expect(movedLink('new.example', OLD, '/')).toBeNull()
    expect(movedLink('http://new.example', OLD, '/')).toBeNull()
    expect(movedLink('javascript:alert(1)', OLD, '/')).toBeNull()
  })

  it('이미 새 주소에 있으면 안내하지 않는다', () => {
    expect(movedLink('https://new.example/', 'https://new.example', '/')).toBeNull()
  })
})
