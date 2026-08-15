import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  destinationLabel: { defaultMessage: 'Destination' },
  kindLabel: { defaultMessage: 'Link to' },
  kindDocument: { defaultMessage: 'Document' },
  kindExternal: { defaultMessage: 'External' },
  kindAsset: { defaultMessage: 'Asset' },
  documentLabel: { defaultMessage: 'Document' },
  documentPlaceholder: { defaultMessage: 'Select a document…' },
  documentRequired: { defaultMessage: 'Please select a document.' },
  urlLabel: { defaultMessage: 'URL' },
  urlInvalid: {
    defaultMessage:
      'Enter an http(s) address, a mailto: or tel: link, or a path starting with "/".',
  },
  assetLabel: { defaultMessage: 'Asset' },
  assetRequired: { defaultMessage: 'Please select an asset.' },
  downloadLabel: { defaultMessage: 'Force download' },
  optionsLabel: { defaultMessage: 'Options' },
  targetLabel: { defaultMessage: 'Target' },
  targetSelf: { defaultMessage: 'Same tab' },
  targetBlank: { defaultMessage: 'New tab' },
  queryLabel: { defaultMessage: 'Query' },
  queryPlaceholder: { defaultMessage: 'utm_source=newsletter' },
  queryInvalid: { defaultMessage: 'Leave out "?" and "#".' },
  anchorLabel: { defaultMessage: 'Anchor' },
  anchorPlaceholder: { defaultMessage: 'section-2' },
  anchorInvalid: { defaultMessage: 'Leave out "#" and spaces.' },
})
