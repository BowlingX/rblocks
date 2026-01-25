import { Rows01 } from '@untitledui/icons/Rows01';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const stackSchema = defineComponent({
  type: 'stack',
  treeIcon: <Rows01 />,
  props: field.object({
    gap: field.number({ label: 'Gap' }),
    direction: field.enum(['vertical', 'horizontal'], { label: 'Direction' }),
  }),
  slots: {
    children: { label: 'Children' },
  },
});

export type StackProps = PropsOf<typeof stackSchema>;
