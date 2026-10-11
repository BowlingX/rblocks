import { link } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { PanelBottom } from 'lucide-react'

import { inline, paragraph } from './richtext-defaults'

function navLink(label: string) {
  return { label: inline(label), link: null }
}

function column(title: string, ...labels: string[]) {
  return { title: inline(title), links: labels.map((label) => navLink(label)) }
}

export const footerSchema = defineComponent({
  type: 'footer',
  displayLabel: 'Footer',
  category: 'Layout',
  treeIcon: <PanelBottom />,
  defaultValues: () => ({
    brand: {
      name: inline('ADONIS'),
      eyebrow: inline('HOTELS · GREECE'),
      description: paragraph(
        'Five family-owned houses across the Greek islands, kept by three generations since 1987. The Aegean, without hurry.',
      ),
    },
    contact: {
      phone: '+30 210 555 0134',
      email: 'concierge@adonis-hotels.gr',
      address: '4 Dionysiou Areopagitou, 117 42 Athens',
    },
    columns: [
      column(
        'HOTELS',
        'Caldera Suites · Santorini',
        'Riviera · Athens',
        'Blue · Mykonos',
        'Elounda Bay · Crete',
        'Palazzo · Corfu',
      ),
      column(
        'COMPANY',
        'Our story',
        'Sustainability',
        'Careers',
        'Press',
        'The Journal',
      ),
      column(
        'SUPPORT',
        'FAQ',
        'Cancellation',
        'Payment & security',
        'Terms',
        'Privacy',
      ),
    ],
    copyright: inline('© 2026 Adonis Hotels & Resorts S.A. · Athens, Greece'),
    socialLinks: [
      { label: inline('INSTAGRAM'), url: 'https://www.instagram.com/' },
      { label: inline('FACEBOOK'), url: 'https://www.facebook.com/' },
      { label: inline('PINTEREST'), url: 'https://www.pinterest.com/' },
    ],
    paymentMethods: inline('Visa · Mastercard · Amex · PayPal · Klarna'),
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
        description: field.richtext({
          label: 'Description',
          singleBlock: { tag: 'paragraph' },
          nodeClasses: {
            paragraph:
              'mt-[22px] max-w-[38ch] text-[13.5px] font-medium leading-[1.8] text-sand/60',
          },
        }),
      },
      { label: 'Brand' },
    ),
    contact: field.object(
      {
        phone: field.string({ label: 'Phone' }),
        email: field.email({ label: 'Email' }),
        address: field.string({ label: 'Address' }),
      },
      { label: 'Contact' },
    ),
    columns: field
      .array(
        field.object({
          title: field.richtext({
            label: 'Title',
            singleBlock: { tag: 'inline' },
          }),
          links: field
            .array(
              field.object({
                label: field.richtext({
                  label: 'Label',
                  singleBlock: { tag: 'inline' },
                  features: [],
                }),
                link: link({ label: 'Page' }),
              }),
              { label: 'Links' },
            )
            .max(8),
        }),
        { label: 'Link columns' },
      )
      .max(4),
    copyright: field.richtext({
      label: 'Copyright',
      singleBlock: { tag: 'inline' },
    }),
    socialLinks: field
      .array(
        field.object({
          label: field.richtext({
            label: 'Label',
            singleBlock: { tag: 'inline' },
            features: [],
          }),
          url: field.httpUrl({ label: 'URL' }),
        }),
        { label: 'Social links' },
      )
      .max(6),
    paymentMethods: field.richtext({
      label: 'Payment methods',
      singleBlock: { tag: 'inline' },
    }),
  }),
})

export type FooterProps = PropsOf<typeof footerSchema>
