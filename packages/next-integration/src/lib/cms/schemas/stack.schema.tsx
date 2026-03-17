import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Rows3 } from 'lucide-react'

export const stackSchema = defineComponent({
  type: 'stack',
  displayLabel: 'Stack',
  treeIcon: <Rows3 />,
  props: field.object({
    gap: field.number({ label: 'Gap' }),
    direction: field.enum({
      label: 'Direction',
      options: ['vertical', 'horizontal'],
    }),
  }),
  defaultValues: () => ({ gap: 16, direction: 'vertical' as const }),
  slots: {
    children: { label: 'Children' },
  },
  defaultSlots: {
    children: [
      {
        type: 'section',
        props: { background: 'gray', padding: 'large', maxWidth: 'wide' },
        defaultSlots: {
          children: [
            {
              type: 'twoColumns',
              props: {
                gap: 'large',
                leftWidth: '1/2',
                verticalAlign: 'center',
                reverseOnMobile: false,
              },
              defaultSlots: {
                left: [
                  {
                    type: 'imageSection',
                    props: {
                      imageUrl:
                        'https://images.unsplash.com/photo-1551434678-e076c223a692?w=800&q=80',
                      alt: 'Team collaborating on a project',
                      fullWidth: false,
                    },
                  },
                ],
                right: [
                  {
                    type: 'cta',
                    props: {
                      primaryButtonText: 'Get Started',
                      secondaryButtonText: 'Learn More',
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  },
})

export type StackProps = PropsOf<typeof stackSchema>
