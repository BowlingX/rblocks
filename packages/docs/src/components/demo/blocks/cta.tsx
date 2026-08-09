'use client'

import { ArrowRight } from 'lucide-react'

import type { CtaProps } from '../schemas'

export function Cta({ headline, command, buttonLabel }: CtaProps) {
  return (
    <section className="border-t border-zinc-200 bg-white py-16 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-5 px-6 text-center">
        {headline}
        <code className="rounded-lg border border-zinc-200 bg-zinc-100 px-4 py-2 font-mono text-sm text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          {command}
        </code>
        <span className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
          {buttonLabel}
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </section>
  )
}
