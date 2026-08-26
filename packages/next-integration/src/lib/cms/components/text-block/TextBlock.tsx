import { useMemo } from 'react'

import type { TextBlockProps } from '../../schemas/text-block.schema'

export function TextBlock({ body, paddingTop, paddingBottom }: TextBlockProps) {
  const paddingStyle = useMemo(
    () => ({
      paddingTop: paddingTop ?? 72,
      paddingBottom: paddingBottom ?? 72,
    }),
    [paddingTop, paddingBottom],
  )
  return (
    <section className="bg-sand">
      <div
        className="mx-auto prose prose-lg px-8 marker:text-gold prose-headings:text-navy prose-a:text-navy prose-a:decoration-gold"
        style={paddingStyle}
      >
        {body}
      </div>
    </section>
  )
}
