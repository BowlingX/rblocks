'use client'

import type { QuoteProps } from '../schemas'

export function QuoteBlock({ text, author, role }: QuoteProps) {
  return (
    <section className="bg-zinc-50 py-14 dark:bg-zinc-950">
      <figure className="mx-auto w-full max-w-3xl border-l-2 border-zinc-300 px-6 dark:border-zinc-700">
        {text}
        <figcaption className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            {author}
          </span>
          {' · '}
          {role}
        </figcaption>
      </figure>
    </section>
  )
}
