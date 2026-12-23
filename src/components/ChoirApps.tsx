import { CHOIR_APPS } from '../lib/apps'
import { ExternalIcon, PianoIcon, ScoreIcon } from './icons'
import { Badge, Section } from './ui'

const ICONS = { piano: PianoIcon, score: ScoreIcon }

/** 성가대가 함께 쓰는 다른 앱으로 가는 자리. 줄 전체가 눌린다. */
export function ChoirApps() {
  return (
    <Section title="성가대 앱">
      <ul className="card divide-y divide-stone-100 overflow-hidden">
        {CHOIR_APPS.map(({ 이름, 주소, 설명, 표시, 아이콘 }) => {
          const Icon = ICONS[아이콘]
          return (
            <li key={주소}>
              <a
                href={주소}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-800 text-white">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold">{이름}</span>
                    {표시 && <Badge>{표시}</Badge>}
                  </span>
                  <span className="mt-0.5 block break-keep text-sm text-stone-500">{설명}</span>
                </span>
                <ExternalIcon className="h-5 w-5 text-stone-400" label="새 창에서 열기" />
              </a>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
