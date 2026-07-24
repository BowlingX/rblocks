import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { BadgeCheck } from 'lucide-react'

import { inline } from './richtext-defaults'

const ICON_OPTIONS = [
  { value: 'check', label: 'Check' },
  { value: 'shield', label: 'Shield' },
  { value: 'lock', label: 'Lock' },
  { value: 'card', label: 'Card' },
  { value: 'calendar', label: 'Calendar' },
  { value: 'home', label: 'Home' },
  { value: 'star', label: 'Star' },
  { value: 'heart', label: 'Heart' },
  { value: 'award', label: 'Award' },
] as const

type IconName = (typeof ICON_OPTIONS)[number]['value']

function badge(icon: IconName, title: string, subtitle: string) {
  return { icon, title: inline(title), subtitle: inline(subtitle) }
}

export const trustBadgesSchema = defineComponent({
  type: 'trustBadges',
  displayLabel: 'Trust Badges',
  treeIcon: <BadgeCheck />,
  defaultValues: () => ({
    paddingTop: 26,
    paddingBottom: 26,
    badges: [
      badge('check', 'Best rate guarantee', 'Always lowest when booked direct'),
      badge(
        'calendar',
        'Flexible cancellation',
        'Free up to 7 days before arrival',
      ),
      badge(
        'home',
        'Family-owned since 1987',
        'Three generations of Greek hospitality',
      ),
      badge('card', 'Secure payment', 'Visa · Mastercard · Amex · PayPal'),
    ],
  }),
  props: field.object({
    paddingTop: field
      .number({ label: 'Padding top' })
      .min(0)
      .max(240)
      .multipleOf(2),
    paddingBottom: field
      .number({ label: 'Padding bottom' })
      .min(0)
      .max(240)
      .multipleOf(2),
    badges: field
      .array(
        field.object({
          icon: field.enum({ label: 'Icon', options: ICON_OPTIONS }),
          title: field.richtext({
            label: 'Title',
            singleBlock: { tag: 'inline' },
          }),
          subtitle: field.richtext({
            label: 'Subtitle',
            singleBlock: { tag: 'inline' },
          }),
        }),
        { label: 'Badges' },
      )
      .max(4),
  }),
  editor: {
    spacing: [
      { field: 'paddingTop', side: 'top' },
      { field: 'paddingBottom', side: 'bottom' },
    ],
  },
})

export type TrustBadgesProps = PropsOf<typeof trustBadgesSchema>
