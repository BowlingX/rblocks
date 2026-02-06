import { Type } from 'lucide-react';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const textSchema = defineComponent({
  type: 'text',
  treeIcon: <Type />,
  props: field.object({
    content: field.richtext({ label: 'Content' }),
    tag: field.enum(['p', 'h1', 'h2', 'h3', 'span'] as const, { label: 'Tag' }),
    foo: field.array(field.string(), { label: 'Foo' }),
    blub: field.object({
      bar: field.string({ label: 'Bar' }),
      baz: field.number({ label: 'Baz' }),
      xyz: field.array(field.object({ qux: field.array(field.string()) })),
    }),
  }),
});

export type TextProps = PropsOf<typeof textSchema>;
