import type { TextBlockProps } from '@/lib/cms/schemas/text-block.schema'

import { usePaddingStyle } from '../use-padding-style'

export function TextBlock({ body, paddingTop, paddingBottom }: TextBlockProps) {
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom, 72)
  return (
    <section className="bg-sand">
      <div
        className="mx-auto prose prose-lg px-8 marker:text-gold prose-headings:text-navy prose-a:text-navy prose-a:decoration-gold prose-table:my-2"
        style={paddingStyle}
      >
        {body}
      </div>
    </section>
  )
}
