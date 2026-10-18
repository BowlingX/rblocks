import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  preview: { defaultMessage: 'Draft preview' },
  expired: { defaultMessage: 'Preview expired' },
  date: { defaultMessage: 'Simulated date and time' },
  apply: { defaultMessage: 'Apply' },
  applying: { defaultMessage: 'Applying…' },
  applyFailed: {
    defaultMessage:
      'Could not apply preview settings. Your changes are kept. Please try again.',
  },
  renewalFailed: {
    defaultMessage:
      'Could not renew preview access. Sign in to the editor, then try Apply again.',
  },
  exit: { defaultMessage: 'Exit preview' },
  mode: { defaultMessage: 'Selection' },
  automatic: { defaultMessage: 'Auto' },
  dateMode: { defaultMessage: 'Simulate Date' },
  specificVariant: { defaultMessage: 'Specific' },
  variant: { defaultMessage: 'Variant' },
  renderedVariant: { defaultMessage: 'Rendered variant' },
  pinned: { defaultMessage: 'Pinned for this document' },
  scheduled: { defaultMessage: 'Selected by schedule' },
  pinHelp: {
    defaultMessage:
      'A pinned variant applies wherever this document is used. Other documents follow their own selection. The pin is kept when you leave this page.',
  },
  scheduleHelp: {
    defaultMessage:
      'Automatic and simulated date apply site-wide and clear all variant pins.',
  },
  otherPins: {
    defaultMessage:
      'Variant pins are saved for other documents. They do not override this page’s selection.',
  },
  noDocument: { defaultMessage: 'This route has no page variant to select.' },
  reopen: { defaultMessage: 'Open preview again from the editor.' },
})
