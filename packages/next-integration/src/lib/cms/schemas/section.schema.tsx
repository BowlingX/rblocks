import { Box } from '@untitledui/icons/Box';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const sectionSchema = defineComponent({
  type: 'section',
  treeIcon: <Box />,
  props: field.object({
    background: field.enum(['white', 'gray', 'dark'], {
      label: 'Background',
    }),
    padding: field.enum(['none', 'small', 'medium', 'large'], {
      label: 'Padding',
    }),
    maxWidth: field.enum(['narrow', 'medium', 'wide', 'full'], {
      label: 'Max Width',
    }),
  }),
  slots: {
    children: { label: 'Content' },
  },
  defaultValues: () => ({
    background: 'white',
    padding: 'medium',
    maxWidth: 'wide',
  }),
});

export type SectionProps = PropsOf<typeof sectionSchema>;
