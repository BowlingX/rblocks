// lib/cms/components/Text.tsx

import { memo } from 'react'

import type { TextProps } from '../schemas/text.schema'

const FooRender = memo(function Inner({ foo }: { foo: string[] }) {
  return (
    <ul>
      {foo?.map((f, index) => (
        // Primitive array — no `__id` available; fall back to value+index.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={`${f}-${index}`}>{f}</li>
      ))}
    </ul>
  )
})

const ObjRenderer = memo(function Inner({
  blub,
}: {
  blub: { bar: string; baz: number }
}) {
  return (
    <div>
      <h1>{blub?.bar}</h1>
      <h2>{blub?.baz}</h2>
    </div>
  )
})

export function Text({ tag, content, foo, blub }: TextProps) {
  const Tag = tag
  return (
    <div>
      <Tag>{content}</Tag>
      <br />
      <FooRender foo={foo} />
      <ObjRenderer blub={blub} />
    </div>
  )
}
