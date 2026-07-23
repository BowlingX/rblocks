import { link } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { PanelTop } from 'lucide-react'

function inline(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'inlineSpan', content: [{ type: 'text', text }] }],
  }
}

export const headerSchema = defineComponent({
  type: 'header',
  displayLabel: 'Header',
  treeIcon: <PanelTop />,
  defaultValues: () => ({
    brand: {
      name: inline('ADONIS'),
      eyebrow: inline('HOTELS · GREECE'),
      homeLink: null,
    },
    navItems: [
      { label: inline('Hotels'), link: null },
      { label: inline('Destinations'), link: null },
      { label: inline('Offers'), link: null },
      { label: inline('Experiences'), link: null },
      { label: inline('Journal'), link: null },
    ],
    cta: { label: inline('Book Now'), link: null },
    topBar: {
      enabled: true,
      phone: '+30 210 555 0134',
      email: 'concierge@adonis-hotels.gr',
      bookingLabel: inline('My Booking'),
      bookingLink: null,
      language: 'EN',
    },
  }),
  props: field.object({
    brand: field.object(
      {
        name: field.richtext({
          label: 'Brand name',
          singleBlock: { tag: 'inline' },
        }),
        eyebrow: field.richtext({
          label: 'Eyebrow',
          singleBlock: { tag: 'inline' },
        }),
        homeLink: link({ label: 'Logo links to' }),
      },
      { label: 'Brand' },
    ),
    navItems: field
      .array(
        field.object({
          label: field.richtext({
            label: 'Label',
            singleBlock: { tag: 'inline' },
          }),
          link: link({ label: 'Page' }),
        }),
        { label: 'Navigation items' },
      )
      .max(6),
    cta: field.object(
      {
        label: field.richtext({
          label: 'Button label',
          singleBlock: { tag: 'inline' },
        }),
        link: link({ label: 'Page' }),
      },
      { label: 'Book Now button' },
    ),
    topBar: field.object(
      {
        enabled: field.boolean({ label: 'Show top bar' }),
        phone: field.string({ label: 'Phone' }),
        email: field.string({ label: 'Email' }),
        bookingLabel: field.richtext({
          label: 'Booking link label',
          singleBlock: { tag: 'inline' },
        }),
        bookingLink: link({ label: 'Booking page' }),
        language: field.string({ label: 'Language label' }),
      },
      { label: 'Top bar' },
    ),
  }),
})

export type HeaderProps = PropsOf<typeof headerSchema>
