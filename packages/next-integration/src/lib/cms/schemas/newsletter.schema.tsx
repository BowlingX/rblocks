import type { ReactNode } from 'react'

import {
  defineComponent,
  editorApi,
  field,
  type PropsOf,
} from '@rblocks/core/schema'
import { Mail, MailCheck, MailWarning, MailX, Repeat } from 'lucide-react'

import type { SubscribeStatus } from '../actions/newsletter'

import { heading, inline, paragraph } from './richtext-defaults'

type NewsletterEditorApi = {
  cycleState(): void
  previewState(): SubscribeStatus
}

const STATE_ICONS: Record<SubscribeStatus, ReactNode> = {
  idle: <Repeat />,
  invalid: <MailX />,
  duplicate: <MailWarning />,
  success: <MailCheck />,
}

export const newsletterSchema = defineComponent({
  type: 'newsletter',
  displayLabel: 'Newsletter',
  treeIcon: <Mail />,
  defaultValues: () => ({
    paddingTop: 96,
    paddingBottom: 96,
    eyebrow: inline('THE ADONIS JOURNAL'),
    title: heading('Postcards, not spam', 2),
    description: paragraph(
      'One letter a month — openings, private offers and slow stories from the islands.',
    ),
    placeholder: 'Your email address',
    buttonLabel: inline('Subscribe'),
    errors: {
      invalid: inline('Please enter a valid email address.'),
      duplicate: inline('This address is already on the list.'),
    },
    success: {
      title: inline('Καλώς ήρθατε — welcome to the Journal.'),
      text: inline('Your first letter arrives this month.'),
    },
    footnote: inline('Unsubscribe anytime. We never share your address.'),
  }),
  props: field.object({
    paddingTop: field
      .number({ label: 'Padding top', unit: 'px' })
      .min(0)
      .max(240)
      .multipleOf(4),
    paddingBottom: field
      .number({ label: 'Padding bottom', unit: 'px' })
      .min(0)
      .max(240)
      .multipleOf(4),
    eyebrow: field.richtext({
      label: 'Eyebrow',
      singleBlock: { tag: 'inline' },
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'font-display text-[clamp(30px,3.4vw,44px)] leading-[1.12] text-balance text-navy',
      },
    }),
    description: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-[14.5px] font-medium leading-[1.75] text-slate-muted',
      },
    }),
    placeholder: field.string({ label: 'Input placeholder' }),
    buttonLabel: field.richtext({
      label: 'Button label',
      singleBlock: { tag: 'inline' },
    }),
    errors: field.object(
      {
        invalid: field.richtext({
          label: 'Invalid address',
          singleBlock: { tag: 'inline' },
        }),
        duplicate: field.richtext({
          label: 'Already subscribed',
          singleBlock: { tag: 'inline' },
        }),
      },
      { label: 'Error messages', widget: 'collapsed' },
    ),
    success: field.object(
      {
        title: field.richtext({
          label: 'Title',
          singleBlock: { tag: 'inline' },
        }),
        text: field.richtext({
          label: 'Text',
          singleBlock: { tag: 'inline' },
        }),
      },
      { label: 'Success state', widget: 'collapsed' },
    ),
    footnote: field.richtext({
      label: 'Footnote',
      singleBlock: { tag: 'inline' },
    }),
  }),
  editor: {
    api: editorApi<NewsletterEditorApi>(),
    actions: [
      {
        id: 'cycle-state',
        label: 'Preview next form state',
        icon: (_props, api) => STATE_ICONS[api.previewState()],
        run: ({ api }) => api.cycleState(),
      },
    ],
    spacing: [
      { field: 'paddingTop', side: 'top' },
      { field: 'paddingBottom', side: 'bottom' },
    ],
  },
})

export type NewsletterProps = PropsOf<typeof newsletterSchema>
