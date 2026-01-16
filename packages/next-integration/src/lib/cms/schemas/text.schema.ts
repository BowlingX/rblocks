import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string({ label: 'Content' }),
    tag: field.enum(['p', 'h1', 'h2', 'h3', 'span'] as const, { label: 'Tag' }),
  }),
});

export type TextProps = PropsOf<typeof textSchema>;
