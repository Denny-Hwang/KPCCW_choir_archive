import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useArchive } from '../lib/useArchive'
import { groupServicesByMonth, totalAttendance } from '../lib/derive'
import { formatMonth, formatMonthDay, monthKey, todayKey, weekdayOf } from '../lib/date'
import { normalizeLink } from '../lib/youtube'
import { Empty, RecordingButton, Spinner } from '../components/ui'
import { PartLinkChips } from '../components/PartLinks'
import { RecordingMini, RecordingThumb } from '../components/RecordingThumb'

/** 월별 아카이브 (§6.2). 연도 경계는 저장이 평면이라 자연히 넘어간다 (§3). */
export default function Archive() {
  // 홈의 "지난 찬양"에서 /archive/2025-10 으로 들어온다. 그 달을 펼치고 그리로 스크롤한다.
  const { month: target } = useParams()
  const { data, loading, songs, links } = useArchive()
  const groups = useMemo(() => groupServicesByMonth(data.services), [data.services])
  const [open, setOpen] = useState<Set<string>>(() => new Set([target || monthKey(todayKey())]))
  const [year, setYear] = useState<string>(target ? target.slice(0, 4) : '')
  const targetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!target) return
    setOpen((prev) => new Set(prev).add(target))
    setYear(target.slice(0, 4))
  }, [target])

  useEffect(() => {
    if (target && targetRef.current) targetRef.current.scrollIntoView({ block: 'start' })
  }, [target, loading])

  if (loading && !data.services.length) return <Spinner />
  if (!groups.length) return <Empty title="아직 기록된 찬양이 없습니다." />

  const years = [...new Set(groups.map((g) => g.month.slice(0, 4)))].sort((a, b) => b.localeCompare(a))
  const visible = year ? groups.filter((g) => g.month.startsWith(year)) : groups

  function toggle(month: string) {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(month)) next.delete(month)
      else next.add(month)
      return next
    })
  }

  return (
    <div className="space-y-4">
      {/* 붉은색은 "그 날의 찬양기록"에만 쓴다. 게시판 전체로 가는 이 버튼까지 붉으면
          목록에서 가장 큰 소리를 내는 것이 가장 덜 구체적인 동작이 된다. */}
      {data.config.예배영상URL && (
        <RecordingButton fallbackUrl={data.config.예배영상URL} tone="quiet" />
      )}

      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setYear('')}
          className={`chip ${year === '' ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-600'}`}
        >
          전체
        </button>
        {years.map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => setYear(y)}
            className={`chip ${year === y ? 'bg-stone-800 text-white' : 'bg-stone-100 text-stone-600'}`}
          >
            {y}년
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((group) => {
          const expanded = open.has(group.month)
          // 접힌 달도 그림으로 알아볼 수 있게, 그 달의 가장 최근 찬양기록을 머리줄에 둔다.
          const preview = group.services.find((s) => s.기록영상URL)?.기록영상URL
          return (
            <div
              key={group.month}
              ref={group.month === target ? targetRef : undefined}
              className={`card overflow-hidden ${
                group.month === target ? 'ring-2 ring-stone-800 ring-offset-2 ring-offset-paper' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(group.month)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span className="text-lg font-bold">{formatMonth(group.month)}</span>
                <span className="flex items-center gap-1 text-sm text-stone-400">
                  {!expanded && preview && <RecordingMini url={preview} />}
                  <span className="ml-1">{group.services.length}회</span>
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden
                    className={`h-6 w-6 transition-transform ${expanded ? 'rotate-90' : ''}`}
                  >
                    <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </button>

              {expanded && (
                <ul className="divide-y divide-stone-100 border-t border-stone-100">
                  {group.services.map((service) => {
                    const total = totalAttendance(service)
                    const record = service.기록영상URL ? normalizeLink(service.기록영상URL, null) : null
                    return (
                      <li key={`${service.찬양일}-${service.예배구분}`} className="px-4 py-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-base font-semibold">
                            {formatMonthDay(service.찬양일)} ({weekdayOf(service.찬양일)})
                            {service.예배구분 && <span className="ml-1 text-xs font-normal text-stone-400">{service.예배구분}</span>}
                          </p>
                          {total != null && (
                            <p className="shrink-0 text-xs text-stone-500">
                              S{service.S인원 ?? 0} A{service.A인원 ?? 0} T{service.T인원 ?? 0} B{service.B인원 ?? 0} · 총{' '}
                              {total}
                            </p>
                          )}
                        </div>

                        <ul className="mt-1 space-y-0.5">
                          {service.곡.length ? (
                            service.곡.map((표시명) => {
                              const song = songs.get(표시명)
                              return (
                                <li key={표시명} className="text-[15px]">
                                  {/* 목록에서는 곡 상세로 보내지 않는다. 여기서 필요한 것은
                                      곡 이름과 파트 링크지, 한 단계 더 들어가는 것이 아니다. */}
                                  {song?.제목 || 표시명}
                                  {song?.곡코드 && <span className="ml-1 text-xs text-stone-400">{song.곡코드}</span>}
                                  <PartLinkChips
                                    links={links.get(표시명) ?? []}
                                    order={data.config.공지_파트순서}
                                  />
                                </li>
                              )
                            })
                          ) : (
                            <li className="text-sm text-stone-400">선곡 기록 없음</li>
                          )}
                        </ul>

                        {record && (
                          <div className="mt-2">
                            <RecordingThumb
                              url={record.shareUrl}
                              title={service.곡.map((표시명) => songs.get(표시명)?.제목 || 표시명).join(' / ')}
                            />
                          </div>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-stone-500">
                          {service.세션 && <span>세션 {service.세션}</span>}
                          {service.메모 && <span className="text-stone-400">{service.메모}</span>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
