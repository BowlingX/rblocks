import { Columns02 } from '@untitledui/icons/Columns02';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const twoColumnsSchema = defineComponent({
  type: 'twoColumns',
  treeIcon: <Columns02 />,
  props: field.object({
    gap: field.enum(['none', 'small', 'medium', 'large'], {
      label: 'Gap',
    }),
    leftWidth: field.enum(['1/3', '1/2', '2/3'], {
      label: 'Left Column Width',
    }),
    verticalAlign: field.enum(['top', 'center', 'bottom'], {
      label: 'Vertical Alignment',
    }),
    reverseOnMobile: field.boolean({
      label: 'Reverse on Mobile',
    }),
  }),
  slots: {
    left: { label: 'Left Column' },
    right: { label: 'Right Column' },
  },
  defaultValues: () => ({
    gap: 'medium',
    leftWidth: '1/2',
    verticalAlign: 'top',
    reverseOnMobile: false,
  }),
});

export type TwoColumnsProps = PropsOf<typeof twoColumnsSchema>;
