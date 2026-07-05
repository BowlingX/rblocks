import { linkHref } from '@rblocks/core/fields'

import type { SectionProps, TextProps } from './schemas'

export function TextBlock({ content }: TextProps) {
  return <p className="text-base text-gray-800">{content}</p>
}

export function SectionBlock({ title, moreLink, slots }: SectionProps) {
  const href = linkHref(moreLink)
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-5xl font-semibold text-gray-900">{title}</h2>
      <div className="gap-5 flex flex-col">{slots.children}</div>
      {href && (
        <a
          href={href}
          className="mt-4 inline-block text-sm text-indigo-600 underline underline-offset-4"
        >
          {moreLink?.slugPath}
        </a>
      )}
    </div>
  )
}
