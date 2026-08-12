'use client'

import { useMemo } from 'react'

import type { SpacedTextProps } from './spacing.schema'

export function SpacedText({
  title,
  text,
  paddingTop,
  paddingBottom,
}: SpacedTextProps) {
  const paddingStyle = useMemo(
    () => ({ paddingTop, paddingBottom }),
    [paddingTop, paddingBottom],
  )
  return (
    <section className="bg-white px-10 dark:bg-zinc-950">
      <div
        className="mx-auto max-w-xl bg-violet-500/5 dark:bg-violet-400/10"
        style={paddingStyle}
      >
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          {title}
        </h3>
        <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {text}
        </div>
      </div>
    </section>
  )
}
