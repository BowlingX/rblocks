import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Type } from 'lucide-react'

export const textSchema = defineComponent({
  type: 'text',
  displayLabel: 'Text',
  treeIcon: <Type />,
  defaultValues: () => ({
    tag: 'p' as const,
    foo: [],
    blub: { bar: '', baz: 0, xyz: [] },
  }),
  props: field.object({
    content: field.richtext({ label: 'Content' }),
    tag: field.enum({ label: 'Tag', options: ['p', 'h1', 'h2', 'h3', 'span'] }),
    foo: field.array(field.string(), { label: 'Foo' }),
    blub: field.object({
      bar: field.string({ label: 'Bar' }),
      baz: field.number({ label: 'Baz' }),
      xyz: field.array(field.object({ qux: field.array(field.string()) })),
    }),
  }),
})

export type TextProps = PropsOf<typeof textSchema>
