import { attendanceOf } from '../lib/derive'
import type { Service } from '../lib/types'
import { PeopleIcon } from './icons'

/**
 * 그 날 참석 인원. 적힌 것이 없으면 아무것도 그리지 않는다 — 모르는 것을 0명으로 보이면 안 된다.
 *
 * 파트별 인원이 적힌 날은 S·A·T·B를 옆에 붙인다. 영상에서 센 날은 숫자만 둔다.
 */
export function AttendanceBadge({ service }: { service: Service }) {
  const attendance = attendanceOf(service)
  if (!attendance) return null
  const detail =
    attendance.source === 'video'
      ? null
      : `S${service.S인원 ?? 0} A${service.A인원 ?? 0} T${service.T인원 ?? 0} B${service.B인원 ?? 0}`
  return (
    <p className="flex shrink-0 items-center gap-1 text-sm">
      <PeopleIcon className="h-4 w-4 text-stone-500" />
      <span className="font-bold">{attendance.total}명</span>
      {detail && <span className="text-xs text-stone-500">{detail}</span>}
    </p>
  )
}
