import { describe, expect, it } from 'vitest'
import { attendanceOf } from './derive'
import { parseService } from './schema'
import { monthlyCells, yearlyStats } from './stats'

const row = (찬양일: string, 영상인원: unknown = '', extra: Record<string, unknown> = {}) =>
  parseService({ 찬양일, 예배구분: '주일', 곡1: '가곡 (중47-01)', 영상인원, ...extra })

describe('attendanceOf', () => {
  it('파트별 인원이 있으면 영상에서 센 수보다 먼저다', () => {
    expect(attendanceOf(row('2026-10-25', 11, { S인원: 5, A인원: 4, T인원: 2, B인원: 2 }))).toEqual({ total: 13, source: 'parts' })
  })

  it('파트별 인원이 없으면 영상에서 센 수를 쓰고, 둘 다 없으면 null', () => {
    expect(attendanceOf(row('2026-10-25', 11))).toEqual({ total: 11, source: 'video' })
    expect(attendanceOf(row('2026-10-25'))).toBeNull()
  })

  it('영상인원 열이 없는 시트도 읽는다', () => {
    expect(attendanceOf(parseService({ 찬양일: '2026-10-25' }))).toBeNull()
  })
})

describe('yearlyStats', () => {
  const services = [
    row('2025-01-26', 14),
    row('2025-02-23', 16),
    row('2025-12-21', '', { 곡1: '나곡', 곡2: '다곡' }),
    row('2026-01-25', 10),
    row('2027-01-24', 20),
  ]

  it('적힌 찬양만으로 평균을 내고 몇 회를 바탕으로 했는지 함께 준다', () => {
    const [y2026, y2025] = yearlyStats(services, '2026-12-23')
    expect(y2025).toMatchObject({ year: '2025', services: 3, songs: 3, counted: 2, average: 15, min: 14, max: 16 })
    expect(y2026).toMatchObject({ year: '2026', services: 1, counted: 1, average: 10 })
  })

  it('아직 오지 않은 찬양은 세지 않는다', () => {
    expect(yearlyStats(services, '2026-12-23').map((y) => y.year)).toEqual(['2026', '2025'])
  })

  it('인원이 하나도 없는 해는 0명이 아니라 null이다', () => {
    expect(yearlyStats([row('2023-10-29')], '2026-12-23')[0]).toMatchObject({ services: 1, counted: 0, average: null, max: null })
  })
})

describe('monthlyCells', () => {
  it('찬양이 없던 달과 인원을 모르는 달을 구분한다', () => {
    const cells = monthlyCells([row('2026-03-01', 10), row('2026-06-28')], '2026-12-23').get('2026')!
    expect(cells[0]).toBeNull()
    expect(cells[2]).toEqual({ month: '2026-03', services: 1, totals: [10] })
    expect(cells[5]?.totals).toEqual([null])
  })

  it('한 달에 두 번이면 날짜순으로 둘 다 남긴다', () => {
    const cells = monthlyCells([row('2026-04-19', 9), row('2026-04-05', 12)], '2026-12-23').get('2026')!
    expect(cells[3]?.totals).toEqual([12, 9])
  })
})
