import type { NewsletterProps } from '@/lib/cms/schemas/newsletter.schema'

import { Eyebrow } from '../Eyebrow'
import { usePaddingStyle } from '../use-padding-style'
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
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom)

  return (
    <section className="bg-linen px-8" style={paddingStyle}>
      <div className="mx-auto max-w-[620px] text-center">
        <Eyebrow centered>{eyebrow}</Eyebrow>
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
