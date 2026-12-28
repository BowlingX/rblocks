import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Language and region' },
  canvas: { defaultMessage: 'Canvas' },
  canvasNote: {
    defaultMessage:
      'The breakpoints the canvas shows side by side in this browser.',
  },
  language: { defaultMessage: 'Language' },
  timezone: { defaultMessage: 'Timezone' },
  timezonePlaceholder: { defaultMessage: 'Select a timezone' },
  languageUpdated: { defaultMessage: 'Language updated' },
  timezoneUpdated: { defaultMessage: 'Timezone updated' },
  updateFailed: { defaultMessage: 'Could not save preferences' },
})
