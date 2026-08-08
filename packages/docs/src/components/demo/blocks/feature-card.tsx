'use client'

import type { FeatureProps } from '../schemas'

import { FEATURE_ICONS } from '../schemas'

export function FeatureCard({ icon, title, body }: FeatureProps) {
  const Icon = FEATURE_ICONS[icon]
  return (
    <div className="h-full rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
        <Icon className="h-4 w-4" />
      </div>
      <div>{title}</div>
      <div className="mt-1.5">{body}</div>
    </div>
  )
}
