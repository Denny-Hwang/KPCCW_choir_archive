/**
 * 연도별 비교 (§6.6).
 *
 * 인원은 적힌 찬양에서만 평균을 낸다. 해마다 기록된 건수가 다르므로, 평균은 언제나
 * "몇 번 중 몇 번을 바탕으로 했는지"(counted / services)와 함께 다닌다.
 */
import { attendanceOf } from './derive'
import type { Service } from './types'

export interface YearStats {
  year: string
  /** 기록된 찬양 횟수. */
  services: number
  /** 서로 다른 곡 수. */
  songs: number
  /** 인원이 적힌 찬양 횟수. */
  counted: number
  /** 그중 영상에서 센 횟수. */
  fromVideo: number
  average: number | null
  min: number | null
  max: number | null
}

export interface MonthCell {
  /** YYYY-MM — 아카이브로 가는 열쇠. */
  month: string
  services: number
  /** 그 달 찬양마다의 인원, 날짜순. 적히지 않은 날은 null. */
  totals: Array<number | null>
}

/** 아직 오지 않은 찬양은 세지 않는다. */
function sung(services: Service[], today: string): Service[] {
  return services
    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.찬양일) && s.찬양일 <= today)
    .sort((a, b) => a.찬양일.localeCompare(b.찬양일))
}

/** 최신 연도가 위로. */
export function yearlyStats(services: Service[], today: string): YearStats[] {
  const byYear = new Map<string, Service[]>()
  for (const s of sung(services, today)) {
    const year = s.찬양일.slice(0, 4)
    byYear.set(year, [...(byYear.get(year) ?? []), s])
  }
  return [...byYear.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([year, list]) => {
      const attendance = list.map(attendanceOf).filter((a) => a !== null)
      const totals = attendance.map((a) => a.total)
      return {
        year,
        services: list.length,
        songs: new Set(list.flatMap((s) => s.곡)).size,
        counted: totals.length,
        fromVideo: attendance.filter((a) => a.source === 'video').length,
        average: totals.length ? totals.reduce((sum, n) => sum + n, 0) / totals.length : null,
        min: totals.length ? Math.min(...totals) : null,
        max: totals.length ? Math.max(...totals) : null,
      }
    })
}

/** `cells.get('2026')?.[0]` = 2026년 1월. 찬양이 없던 달은 null. */
export function monthlyCells(services: Service[], today: string): Map<string, Array<MonthCell | null>> {
  const out = new Map<string, Array<MonthCell | null>>()
  for (const s of sung(services, today)) {
    const year = s.찬양일.slice(0, 4)
    const index = Number(s.찬양일.slice(5, 7)) - 1
    const months = out.get(year) ?? new Array<MonthCell | null>(12).fill(null)
    const cell = months[index] ?? { month: s.찬양일.slice(0, 7), services: 0, totals: [] }
    cell.services += 1
    cell.totals.push(attendanceOf(s)?.total ?? null)
    months[index] = cell
    out.set(year, months)
  }
  return out
}
