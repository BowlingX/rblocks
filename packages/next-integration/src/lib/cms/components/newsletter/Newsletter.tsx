import { useMemo } from 'react'

import type { NewsletterProps } from '../../schemas/newsletter.schema'

import { NewsletterForm } from './NewsletterForm'

export function Newsletter({
  paddingTop,
  paddingBottom,
  eyebrow,
  title,
  description,
  footnote,
  ...form
}: NewsletterProps) {
  const paddingStyle = useMemo(
    () => ({ paddingTop, paddingBottom }),
    [paddingTop, paddingBottom],
  )

  return (
    <section className="bg-linen px-8" style={paddingStyle}>
      <div className="mx-auto max-w-[620px] text-center">
        <div className="flex items-center justify-center gap-3.5">
          <span className="h-px w-9 bg-gold" />
          <span className="text-xs font-semibold tracking-[0.26em] text-gold">
            {eyebrow}
          </span>
          <span className="h-px w-9 bg-gold" />
        </div>
        <div className="mt-4">{title}</div>
        <div className="mt-3 mb-[34px]">{description}</div>
        <NewsletterForm {...form} />
        <div className="mt-[22px] text-xs leading-[1.6] font-medium text-slate-muted/75">
          {footnote}
        </div>
      </div>
    </section>
  )
}
