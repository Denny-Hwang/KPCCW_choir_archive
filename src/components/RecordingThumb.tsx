import { useState } from 'react'
import { recordingThumbnail } from '../lib/recording'
import { PlayIcon } from './icons'

/**
 * 그 날 찬양기록의 장면. 누르면 영상이 열린다.
 * 그림이 없거나 받지 못하면 전처럼 붉은 `찬양기록` 칩으로 남는다 — 깨진 그림을 보이지 않는다.
 */
export function RecordingThumb({ url, title, className = '' }: { url: string; title: string; className?: string }) {
  const src = recordingThumbnail(url)
  const [failed, setFailed] = useState<string | null>(null)
  const link = { href: url, target: '_blank', rel: 'noreferrer noopener' }

  if (!src || failed === src) {
    return (
      <a {...link} className="chip bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110">
        <PlayIcon className="h-5 w-5" />
        찬양기록
      </a>
    )
  }

  return (
    <a {...link} className={`relative block overflow-hidden rounded-xl bg-stone-200 ${className}`}>
      <img
        src={src}
        alt={`${title} 찬양기록 영상 보기`}
        loading="lazy"
        decoding="async"
        width={640}
        height={360}
        onError={() => setFailed(src)}
        className="aspect-video h-auto w-full object-cover"
      />
      <span
        aria-hidden
        className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-rose-600 py-1 pl-1.5 pr-3 text-sm font-semibold text-white shadow"
      >
        <PlayIcon className="h-5 w-5" />
        찬양기록
      </span>
    </a>
  )
}

/** 목록 한 줄 안에 들어가는 작은 장면. 줄 전체가 이미 링크이므로 그림만 그린다. */
export function RecordingMini({ url }: { url: string }) {
  const src = recordingThumbnail(url)
  const [failed, setFailed] = useState<string | null>(null)
  if (!src || failed === src) {
    return (
      <span className="text-rose-600">
        <PlayIcon label="찬양기록 있음" className="h-5 w-5" />
      </span>
    )
  }
  return (
    <span className="relative block w-20 shrink-0 overflow-hidden rounded-lg bg-stone-200">
      <img
        src={src}
        alt="찬양기록 있음"
        loading="lazy"
        decoding="async"
        width={640}
        height={360}
        onError={() => setFailed(src)}
        className="aspect-video h-auto w-full object-cover"
      />
      <span aria-hidden className="absolute bottom-1 left-1 rounded-full bg-rose-600 p-0.5 text-white">
        <PlayIcon className="h-3.5 w-3.5" />
      </span>
    </span>
  )
}
