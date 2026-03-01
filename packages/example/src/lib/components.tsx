import type { SectionProps, TextProps } from './schemas'

export function TextBlock({ content }: TextProps) {
  return <p className="text-base text-gray-800">{content}</p>
}

export function SectionBlock({ title, slots }: SectionProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-xl font-semibold text-gray-900">{title}</h2>
      <div className="space-y-2">{slots.children}</div>
    </div>
  )
}
