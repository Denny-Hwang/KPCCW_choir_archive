import type { ReactNode } from 'react'

/**
 * 앱 전체가 함께 쓰는 아이콘.
 *
 * 대원 다수가 폰 글씨를 크게 해 두고 보는 연령대라, 10px 남짓한 아이콘은 있으나 마나였다.
 * 크기는 호출부가 className으로 정하되, 기본값을 넉넉하게 둔다.
 */
type IconProps = { className?: string; label?: string }

function Svg({ className = 'h-5 w-5', label, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {children}
    </svg>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 5v14l11-7z" fill="currentColor" />
    </Svg>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  )
}

export function ChurchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3L12 3Z" fill="currentColor" />
    </Svg>
  )
}

export function RefreshIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

/* ---- 탭 아이콘 ---- */

export function HomeTabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function ArchiveTabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  )
}

export function SongTabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M9 18V6l11-2v12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.5" cy="16" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
    </Svg>
  )
}

export function ShelfTabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M4 4h4v16H4zM10 4h4v16h-4zM16.2 4.6l3.8-.9 3 15.6-3.8.9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        transform="translate(-1.2 0)"
      />
    </Svg>
  )
}

export function PlannerTabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4.5" y="3.5" width="15" height="17" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="m8 9 1.5 1.5L12 8M8 15l1.5 1.5L12 14M14.5 9.5H16M14.5 15.5H16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

export function StatsTabIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M4 20.5h16M7 17v-5M12 17V5M17 17V9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </Svg>
  )
}

export function PeopleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3.5" fill="currentColor" />
      <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0z" fill="currentColor" />
      <circle cx="16.8" cy="9" r="2.6" fill="currentColor" />
      <path d="M17.3 19.5h4.2a5 5 0 0 0-6.3-4.8 8 8 0 0 1 2.1 4.8z" fill="currentColor" />
    </Svg>
  )
}

export function ChecklistIcon(props: IconProps) {
  return <PlannerTabIcon {...props} />
}

export function CheckCircleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" />
      <path d="m7.5 12.2 3 3 6-6.2" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

export function AlertCircleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" />
      <path d="M12 7v6.5" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="12" cy="16.8" r="1.4" fill="white" />
    </Svg>
  )
}

/* ---- 다른 성가대 앱 ---- */

export function PianoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M9.2 13v6M14.8 13v6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.7 5h3v8h-3zM13.3 5h3v8h-3z" fill="currentColor" />
    </Svg>
  )
}

export function ScoreIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M6 3.5h8.5L19 8v11.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12.8 15.5V9l2.7 1.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="11" cy="15.6" r="2" fill="currentColor" />
    </Svg>
  )
}

export function ExternalIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M13.5 5H19v5.5M19 5l-8 8M16.5 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}
