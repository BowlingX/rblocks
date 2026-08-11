'use client'

import { ChevronDown } from 'lucide-react'

import type { PanelProps } from './panel.schema'

export function Panel({ title, body, open, highlighted }: PanelProps) {
  return (
    <section className="bg-white p-10 dark:bg-zinc-950">
      <div
        className={`mx-auto max-w-xl rounded-xl border bg-zinc-50 dark:bg-zinc-900 ${
          highlighted
            ? 'border-violet-500 ring-2 ring-violet-500/30'
            : 'border-zinc-200 dark:border-zinc-800'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {title}
          </h3>
          <ChevronDown
            className={`h-4 w-4 text-zinc-500 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
        {open && (
          <div className="border-t border-zinc-200 px-5 py-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            {body}
          </div>
        )}
      </div>
    </section>
  )
}
