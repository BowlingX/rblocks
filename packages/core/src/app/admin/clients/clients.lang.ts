import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  gridLabel: { defaultMessage: 'OAuth clients' },
  emptyTitle: { defaultMessage: 'No OAuth clients' },
  emptyDescription: {
    defaultMessage:
      'Machine clients let scripts and services call the API; connectors register themselves when someone connects them.',
  },
  create: { defaultMessage: 'Create machine client' },
  colName: { defaultMessage: 'Name' },
  colClientId: { defaultMessage: 'Client id' },
  colKind: { defaultMessage: 'Kind' },
  colScopes: { defaultMessage: 'Scopes' },
  colStatus: { defaultMessage: 'Status' },
  colOwner: { defaultMessage: 'Registered by' },
  colCreated: { defaultMessage: 'Created' },
  kindMachine: { defaultMessage: 'Machine' },
  kindApp: { defaultMessage: 'Application' },
  kindSelfRegistered: { defaultMessage: 'Self-registered' },
  actionRotate: { defaultMessage: 'Rotate secret' },
  actionDisable: { defaultMessage: 'Disable' },
  actionEnable: { defaultMessage: 'Enable' },
  actionDelete: { defaultMessage: 'Delete' },
  createTitle: { defaultMessage: 'Create machine client' },
  nameLabel: { defaultMessage: 'Name' },
  clientIdLabel: { defaultMessage: 'Client id' },
  clientIdDescription: { defaultMessage: 'Generated when left empty.' },
  scopesLabel: { defaultMessage: 'Scopes' },
  createSubmit: { defaultMessage: 'Create client' },
  creating: { defaultMessage: 'Creating…' },
  secretTitle: { defaultMessage: 'Client secret for {name}' },
  secretWarning: {
    defaultMessage:
      'Copy the secret now. It is shown only once and cannot be recovered later.',
  },
  clientIdField: { defaultMessage: 'Client id' },
  clientSecretField: { defaultMessage: 'Client secret' },
  done: { defaultMessage: 'Done' },
  secretRotated: { defaultMessage: 'New secret issued for {name}' },
  enabled: { defaultMessage: '{name} enabled' },
  disabled: { defaultMessage: '{name} disabled' },
  deleted: { defaultMessage: '{name} deleted' },
  confirmRotateTitle: { defaultMessage: 'Rotate the secret of {name}?' },
  confirmRotateDescription: {
    defaultMessage:
      'The current secret stops working immediately; you get the new one once.',
  },
  confirmDeleteTitle: { defaultMessage: 'Delete {name}?' },
  confirmDeleteDescription: {
    defaultMessage:
      'Its tokens and consents are revoked. Connectors have to register again.',
  },
  failed: { defaultMessage: 'The change could not be applied' },
})
