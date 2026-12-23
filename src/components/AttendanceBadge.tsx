import { attendanceOf } from '../lib/derive'
import type { Service } from '../lib/types'
import { PeopleIcon } from './icons'

/**
 * 그 날 참석 인원. 적힌 것이 없으면 아무것도 그리지 않는다 — 모르는 것을 0명으로 보이면 안 된다.
 *
 * 영상에서 센 수는 화면에 보인 사람 수라 실제 참석과 다를 수 있다. 숫자만 두면 명부처럼
 * 읽히므로 출처를 바로 옆에 적는다.
 */
export function AttendanceBadge({ service }: { service: Service }) {
  const attendance = attendanceOf(service)
  if (!attendance) return null
  const detail =
    attendance.source === 'video'
      ? '영상으로 셈'
      : `S${service.S인원 ?? 0} A${service.A인원 ?? 0} T${service.T인원 ?? 0} B${service.B인원 ?? 0}`
  return (
    <p className="flex shrink-0 items-center gap-1 text-sm">
      <PeopleIcon className="h-4 w-4 text-stone-500" />
      <span className="font-bold">{attendance.total}명</span>
      <span className="text-xs text-stone-500">{detail}</span>
    </p>
  )
}
