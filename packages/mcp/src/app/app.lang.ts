import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  standaloneHint: {
    defaultMessage:
      'This page renders previews for MCP clients. Open the editor to preview documents directly.',
  },
  openEditor: { defaultMessage: 'Open the editor' },
  waiting: { defaultMessage: 'Waiting for something to preview.' },
  loading: { defaultMessage: 'Loading preview.' },
  empty: { defaultMessage: 'Nothing to render yet.' },
  retry: { defaultMessage: 'Retry' },
  openInEditor: { defaultMessage: 'Open in editor' },
  fullscreen: { defaultMessage: 'Fullscreen' },
  exitFullscreen: { defaultMessage: 'Exit fullscreen' },
  renderFailed: { defaultMessage: 'The preview failed to render.' },
  unreadable: { defaultMessage: 'The preview could not be read.' },
  unexpectedData: {
    defaultMessage: 'The preview answered with unexpected data.',
  },
  hostUnavailable: { defaultMessage: 'The MCP host did not answer.' },
  hostUnverified: {
    defaultMessage:
      'This preview only works inside an MCP client connected to this site.',
  },
  resetView: { defaultMessage: 'Reset view' },
  fitToView: { defaultMessage: 'Fit to view' },
  refreshPreview: { defaultMessage: 'Refresh preview' },
  deleted: { defaultMessage: 'Deleted' },
  nothingPublished: {
    defaultMessage: 'Nothing is published for this document yet.',
  },
  documentUnreadable: {
    defaultMessage:
      'This document could not be read; it may have been deleted.',
  },
  nodeMissing: {
    defaultMessage: 'That part of the document no longer exists.',
  },
  rowMissing: { defaultMessage: 'This entry is no longer in the tree.' },
  rowIsFolder: {
    defaultMessage: 'This entry is a folder and holds no document.',
  },
  unauthenticated: {
    defaultMessage:
      'The session expired. Reconnect the MCP client and try again.',
  },
  secondFactorRequired: {
    defaultMessage:
      'This account must set up a second factor first. Open the editor to set one up, then try again.',
  },
  forbidden: { defaultMessage: 'This account may not read this content.' },
  rateLimited: {
    defaultMessage: 'Too many requests right now. Wait a moment and try again.',
  },
  unavailable: {
    defaultMessage: 'The content service is unreachable. Try again shortly.',
  },
  toolFailed: {
    defaultMessage: 'The preview request failed unexpectedly.',
  },
})
