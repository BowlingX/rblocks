'use client'

import { type CSSProperties, useMemo, useState } from 'react'

import type { HeroProps } from '../schemas'

import { BlocksBackdrop } from '../shader/blocks-backdrop'
import { useDocumentDarkScheme } from '../shader/use-document-dark-scheme'

export function Hero({
  eyebrow,
  title,
  subtitle,
  primaryCtaLabel,
  secondaryCtaLabel,
  accent,
  density,
  intensity,
  backdrop,
}: HeroProps) {
  const [section, setSection] = useState<HTMLElement | null>(null)
  const dark = useDocumentDarkScheme(section)
  const accentStyle = useMemo<CSSProperties>(
    () => ({ backgroundColor: accent }),
    [accent],
  )
  return (
    <section
      ref={setSection}
      className="relative isolate overflow-hidden bg-zinc-50 dark:bg-zinc-950"
    >
      {backdrop === 'blocks' ? (
        <BlocksBackdrop
          accent={accent}
          density={density}
          intensity={intensity}
          dark={dark}
        />
      ) : null}
      <div className="relative z-10 mx-auto flex min-h-[520px] w-full max-w-6xl flex-col justify-center gap-6 px-6 py-20 md:min-h-[600px] md:px-10">
        <div>{eyebrow}</div>
        {title}
        {subtitle}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span
            className="inline-flex cursor-pointer items-center rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-sm"
            style={accentStyle}
          >
            {primaryCtaLabel}
          </span>
          <span className="inline-flex cursor-pointer items-center rounded-full border border-zinc-300 bg-white/60 px-5 py-2.5 text-sm font-medium text-zinc-800 backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-200">
            {secondaryCtaLabel}
          </span>
        </div>
      </div>
    </section>
  )
}
