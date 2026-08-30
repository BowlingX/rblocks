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
})
