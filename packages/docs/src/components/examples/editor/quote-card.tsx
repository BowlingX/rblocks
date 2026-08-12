'use client'

import { useMemo } from 'react'

import type { QuoteCardProps } from './margin.schema'

export function QuoteCard({
  quote,
  attribution,
  marginLeft,
  marginRight,
}: QuoteCardProps) {
  const marginStyle = useMemo(
    () => ({ marginLeft, marginRight }),
    [marginLeft, marginRight],
  )
  return (
    <figure
      style={marginStyle}
      className="rounded-lg border border-violet-200 bg-violet-500/5 px-6 py-5 dark:border-violet-900 dark:bg-violet-400/10"
    >
      <blockquote className="text-base font-medium text-zinc-900 dark:text-zinc-100">
        “{quote}”
      </blockquote>
      <figcaption className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        — {attribution}
      </figcaption>
    </figure>
  )
}
