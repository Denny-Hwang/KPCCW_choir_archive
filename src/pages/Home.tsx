import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useArchive } from '../lib/useArchive'
import { buildNotice, noticeWarnings } from '../lib/notice'
import { buildServiceView, pickFeaturedService, songPath, totalAttendance } from '../lib/derive'
import { daysBetween, formatKoreanTime, formatLongDate, formatMonthDay, monthKey, rehearsalKindOf, todayKey, weekdayOf } from '../lib/date'
import type { Rehearsal } from '../lib/types'
import { AttendanceBadge } from '../components/AttendanceBadge'
import { ChoirApps } from '../components/ChoirApps'
import { PartLinks } from '../components/PartLinks'
import { RehearsalEditDialog } from '../components/RehearsalEditDialog'
import { ChecklistIcon } from '../components/icons'
import { markNoticeCopied } from '../lib/api'
import { recordingThumbnail } from '../lib/recording'
import { youtubeSearchUrl } from '../lib/youtube'
import { RecordingMini, RecordingThumb } from '../components/RecordingThumb'
import { CopyBlock, Empty, RecordingButton, Section, Spinner } from '../components/ui'

/**
 * 홈 — 다가오는 찬양일 (§6.1).
 * 대원 입장에서 필요한 건 사실상 이 화면뿐이다. 곡, 연습 일정, 파트 버튼, 공지 복사.
 *
 * 다음 찬양이 시트에 있으면 그것을, 없으면 가장 최근 찬양을 보여준다. 지난 기록은
 * 아카이브에 다 있으므로 여기서 앞자리를 차지할 이유가 없다. 연습 일정은 곡 바로 아래에
 * 함께 둔다 — "다음 연습이 언제지"가 이 화면을 여는 두 번째 이유다.
 */
export default function Home() {
  const { data, loading, songs, rehearsals } = useArchive()
  const today = todayKey()

  if (loading && !data.services.length) return <Spinner />

  const featured = pickFeaturedService(data.services, today)
  if (!featured) {
    return (
      <div className="space-y-6">
        <Empty
          title="아직 등록된 찬양일이 없습니다."
        />
        <ChoirApps />
      </div>
    )
  }

  const view = buildServiceView(featured, data)
  const notice = buildNotice({
    service: featured,
    rehearsals: view.rehearsals,
    songs: view.songs,
    config: data.config,
  })
  const warnings = noticeWarnings(view.songs)
  const upcoming = featured.찬양일 >= today
  const daysLeft = upcoming ? daysBetween(today, featured.찬양일) : null

  // 다가오는 찬양이면 이후 3개를 가까운 순으로, 지나간 것뿐이면 직전 3개를 최근 순으로.
  // (양쪽 다 오름차순으로 자르면 지난 찬양에서 가장 오래된 것이 올라온다.)
  const others = data.services
    .filter((s) => (upcoming ? s.찬양일 > featured.찬양일 : s.찬양일 < featured.찬양일))
    .sort((a, b) => (upcoming ? a.찬양일.localeCompare(b.찬양일) : b.찬양일.localeCompare(a.찬양일)))
    .slice(0, 3)

  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        <div className="bg-stone-800 px-4 py-3 text-white">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs opacity-70">{upcoming ? '다가오는 찬양' : '가장 최근 찬양'}</p>
            {daysLeft != null && (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                {daysLeft === 0 ? '오늘' : `${daysLeft}일 남음`}
              </span>
            )}
          </div>
          <p className="text-lg font-extrabold">{formatLongDate(featured.찬양일)}</p>
          {featured.예배구분 && <p className="text-xs opacity-80">{featured.예배구분}</p>}
        </div>

        <div className="space-y-4 p-4">
          {!upcoming && (
            <p className="rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500">
              다음 찬양은 아직 정해지지 않았습니다. 정해지면 여기에 나타납니다.
            </p>
          )}

          {view.songs.length ? (
            view.songs.map((song, i) => (
              <div key={song.표시명} className="space-y-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  {view.songs.length > 1 && <span className="text-sm font-bold text-stone-400">{i + 1}.</span>}
                  {song.song ? (
                    <Link to={songPath(song.song)} className="text-lg font-bold underline decoration-stone-300 underline-offset-4">
                      {song.제목}
                    </Link>
                  ) : (
                    <span className="text-lg font-bold">{song.제목}</span>
                  )}
                  {song.song?.곡코드 && <span className="text-xs text-stone-400">{song.song.곡코드}</span>}
                </div>
                <PartLinks
                  links={song.links}
                  order={data.config.공지_파트순서}
                  searchUrl={(part) =>
                    youtubeSearchUrl(
                      song.song ?? { 제목: song.제목, 수록번호: null },
                      data.books.find((b) => b.집코드 === song.song?.집코드),
                      part,
                    )
                  }
                />
              </div>
            ))
          ) : (
            <p className="text-sm text-stone-400">선곡이 아직 입력되지 않았습니다.</p>
          )}

          <RehearsalSchedule
            찬양일={featured.찬양일}
            rehearsals={view.rehearsals}
            today={today}
            upcoming={upcoming}
            header={data.config.공지_연습헤더}
          />

          {view.total != null && (
            <AttendanceBadge service={featured} />
          )}

          {/* 다가오는 찬양에는 아직 찬양기록이 있을 수 없다. 게시판으로 보내는 안내는
              지난 찬양일 때만 뜻이 있다. */}
          {recordingThumbnail(featured.기록영상URL) ? (
            <RecordingThumb url={featured.기록영상URL} title={view.songs.map((s) => s.제목).join(' / ')} />
          ) : (
            <RecordingButton
              recordingUrl={featured.기록영상URL}
              fallbackUrl={upcoming ? undefined : data.config.예배영상URL}
            />
          )}
        </div>
      </div>

      {/* 공지는 총무의 일이고 이건 대원이 쓰는 것이라 공지보다 앞에 둔다. */}
      <ChoirApps />

      <Section title="공지">
        {warnings.length > 0 && (
          <ul className="mb-2 space-y-1 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            {warnings.map((w) => (
              <li key={w}>· {w}</li>
            ))}
          </ul>
        )}
        <CopyBlock text={notice} label="공지 복사" onCopied={() => markNoticeCopied(featured.찬양일)} />
        {/* 총무·지휘자용. 대원에게는 의미 없는 화면이라 탭에 두지 않고 여기서 연다. */}
        <Link to="/ready" className="mt-3 flex items-center gap-1.5 text-sm text-stone-500 underline underline-offset-2">
          <ChecklistIcon className="h-5 w-5" />
          이번 주 준비 상태 (총무·지휘자)
        </Link>
      </Section>

      {others.length > 0 && (
        <Section title={upcoming ? '이후 일정' : '지난 찬양'}>
          <ul className="card divide-y divide-stone-100">
            {others.map((s) => {
              const total = totalAttendance(s)
              const rehearsalCount = (rehearsals.get(s.찬양일) ?? []).length
              return (
                <li key={s.찬양일}>
                  {/* 그냥 목록이면 여기서 막힌다. 그 달 아카이브를 열어 준다. */}
                  <Link
                    to={`/archive/${monthKey(s.찬양일)}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-stone-50"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {formatMonthDay(s.찬양일)}
                        {s.예배구분 && <span className="ml-1 text-xs font-normal text-stone-400">{s.예배구분}</span>}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {s.곡.map((title) => songs.get(title)?.제목 ?? title).join(' / ') || '선곡 미정'}
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-stone-400">
                      {s.기록영상URL && <RecordingMini url={s.기록영상URL} />}
                      {total != null
                        ? `${total}명`
                        : rehearsalCount > 0
                          ? `${rehearsalCount}회 연습`
                          : ''}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

    </div>
  )
}

/**
 * 연습 일정. 다가오는 찬양이면 다음 연습을 굵게, 지난 연습은 흐리게.
 * 지난 찬양에는 일정이 있을 때만 그린다 — 끝난 일정을 "없음"이라고 말할 이유가 없다.
 */
function RehearsalSchedule({
  찬양일,
  rehearsals,
  today,
  upcoming,
  header,
}: {
  찬양일: string
  rehearsals: Rehearsal[]
  today: string
  upcoming: boolean
  header: string
}) {
  const [editing, setEditing] = useState(false)
  if (!rehearsals.length && !upcoming) return null
  const next = rehearsals.find((r) => r.연습일 >= today)
  return (
    <div className="rounded-xl bg-stone-50 p-3">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <p className="text-xs font-bold text-stone-500">{header}</p>
        <button type="button" className="text-xs text-stone-400 underline" onClick={() => setEditing(true)}>
          일정 수정
        </button>
      </div>
      {rehearsals.length ? (
        <ul className="space-y-0.5 text-sm">
          {rehearsals.map((r) => {
            const past = upcoming && r.연습일 < today
            const isNext = upcoming && next === r
            return (
              <li
                key={`${r.연습일}-${r.시각}`}
                className={`flex flex-wrap items-center gap-x-1.5 ${past ? 'text-stone-400 line-through' : ''} ${isNext ? 'font-bold' : ''}`}
              >
                <span>
                  {formatMonthDay(r.연습일)} ({weekdayOf(r.연습일)}) {['주일', '수요일'].includes(rehearsalKindOf(r.연습일)) ? rehearsalKindOf(r.연습일) : r.구분}{' '}
                  {formatKoreanTime(r.시각)}
                </span>
                {r.장소 && <span className="font-normal text-stone-400">· {r.장소}</span>}
                {isNext && <span className="chip bg-stone-800 text-xs text-white">다음 연습</span>}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-stone-400">연습 일정이 아직 등록되지 않았습니다.</p>
      )}
      {editing && <RehearsalEditDialog 찬양일={찬양일} rehearsals={rehearsals} onClose={() => setEditing(false)} />}
    </div>
  )
}
