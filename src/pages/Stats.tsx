import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { todayKey } from '../lib/date'
import { monthlyCells, yearlyStats, type MonthCell, type YearStats } from '../lib/stats'
import { useArchive } from '../lib/useArchive'
import { Empty, Section, Spinner } from '../components/ui'

/** 연도별 통계 (§6.6). 해마다 몇 명이 섰는지, 같은 달끼리는 어떤지 나란히 본다. */
export default function Stats() {
  const { data, loading } = useArchive()
  const today = todayKey()
  const years = useMemo(() => yearlyStats(data.services, today), [data.services, today])
  const cells = useMemo(() => monthlyCells(data.services, today), [data.services, today])

  if (loading && !data.services.length) return <Spinner />
  if (!years.length) return <Empty title="아직 기록된 찬양이 없습니다." />

  // 막대는 0에서 시작한다. 가장 많이 선 날을 끝으로 두면 해마다 같은 자로 잰 것이 된다.
  const scale = Math.max(1, ...years.map((y) => y.max ?? 0))
  const fromVideo = years.reduce((sum, y) => sum + y.fromVideo, 0)

  return (
    <div className="space-y-5">
      <Section title="연도별 참석 인원">
        <ul className="card divide-y divide-stone-100">
          {years.map((y) => (
            <YearRow key={y.year} stats={y} scale={scale} />
          ))}
        </ul>
        <p className="text-[13px] leading-relaxed text-stone-500">
          평균은 인원이 적힌 찬양만으로 냈습니다. 횟수는 시트에 기록된 찬양만 센 것이라, 기록이 덜 남은
          해는 적게 나옵니다.
        </p>
      </Section>

      <Section title="같은 달끼리 비교">
        <MonthTable years={years.map((y) => y.year)} cells={cells} />
        <p className="text-[13px] leading-relaxed text-stone-500">
          숫자는 그 달 찬양에 선 인원이고, 누르면 그 달 기록이 열립니다. <b>–</b>는 찬양했지만 인원을 모르는 달,
          빈칸은 찬양 기록이 없는 달입니다.
        </p>
      </Section>

      {fromVideo > 0 && (
        <p className="rounded-xl bg-stone-100 px-4 py-3 text-[13px] leading-relaxed text-stone-600">
          인원 {fromVideo}건은 찬양기록 영상에 보이는 사람을 센 수입니다. 노래한 대원만 세고 지휘자와 반주자는
          뺐습니다. 가려지거나 화면 밖에 있던 분이 있으면 실제와 다를 수 있습니다.
        </p>
      )}
    </div>
  )
}

function YearRow({ stats, scale }: { stats: YearStats; scale: number }) {
  const { year, services, songs, counted, average, min, max } = stats
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-base font-bold">{year}년</p>
        {average != null ? (
          <p className="text-sm text-stone-500">
            평균 <span className="text-lg font-bold text-ink">{average.toFixed(1)}명</span>
          </p>
        ) : (
          <p className="text-sm text-stone-500">인원 기록 없음</p>
        )}
      </div>
      {average != null && (
        <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-r bg-stone-100">
          <div className="h-full rounded-r bg-indigo-600" style={{ width: `${(average / scale) * 100}%` }} />
        </div>
      )}
      <p className="mt-1.5 text-[13px] text-stone-500">
        찬양 {services}회 · {songs}곡
        {counted > 0 && (
          <>
            {' · '}
            {min === max ? `${min}명` : `${min}~${max}명`} ({counted}회 기준)
          </>
        )}
      </p>
    </li>
  )
}

function MonthTable({ years, cells }: { years: string[]; cells: Map<string, Array<MonthCell | null>> }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full table-fixed text-center text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-stone-500">
            <th scope="col" className="w-12 py-2 text-left font-semibold">
              <span className="sr-only">월</span>
            </th>
            {years.map((y) => (
              <th key={y} scope="col" className="py-2 font-semibold">
                {y}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {Array.from({ length: 12 }, (_, i) => (
            <tr key={i}>
              <th scope="row" className="whitespace-nowrap py-1 pl-3 text-left font-normal text-stone-500">
                {i + 1}월
              </th>
              {years.map((y) => (
                <td key={y} className="p-1">
                  <MonthLink cell={cells.get(y)?.[i] ?? null} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MonthLink({ cell }: { cell: MonthCell | null }) {
  if (!cell) return null
  const known = cell.totals.some((n) => n != null)
  const label = cell.totals.map((n) => n ?? '–').join(' · ')
  return (
    <Link
      to={`/archive/${cell.month}`}
      aria-label={`${cell.month} ${known ? `${label}명` : '인원 기록 없음'}`}
      className={`flex min-h-9 items-center justify-center rounded-lg ${
        known ? 'bg-indigo-50 font-bold hover:bg-indigo-100' : 'text-stone-400 hover:bg-stone-50'
      }`}
    >
      {label}
    </Link>
  )
}
