import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  colStatus: { defaultMessage: 'Status' },
  colUpdated: { defaultMessage: 'Updated' },
  statusDraft: { defaultMessage: 'Draft' },
  statusLive: { defaultMessage: 'Live' },
  statusChanged: { defaultMessage: 'Changed' },
  statusPublishing: {
    defaultMessage: 'Publishing',
    description: 'Item status: goes live with the next publish',
  },
  statusUnpublishing: { defaultMessage: 'Unpublishing' },
  untitled: { defaultMessage: 'Untitled' },
  missingItem: { defaultMessage: 'Missing item' },
  yes: { defaultMessage: 'Yes' },
  open: { defaultMessage: 'Edit' },
  publish: { defaultMessage: 'Publish' },
  cancelUnpublish: { defaultMessage: 'Cancel unpublish' },
  unpublish: { defaultMessage: 'Unpublish' },
  delete: { defaultMessage: 'Delete' },
  empty: { defaultMessage: 'No items yet.' },
  noResults: { defaultMessage: 'No items match the search.' },
})
