import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  clientCount: {
    defaultMessage: '{count, plural, one {# client} other {# clients}}',
  },
  gridLabel: { defaultMessage: 'OAuth clients' },
  emptyTitle: { defaultMessage: 'No OAuth clients' },
  emptyDescription: {
    defaultMessage: 'Let scripts, apps and connectors use rblocks.',
  },
  create: { defaultMessage: 'Create client' },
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
  createTitle: { defaultMessage: 'Create client' },
  nameLabel: { defaultMessage: 'Name' },
  clientIdLabel: { defaultMessage: 'Client id' },
  clientIdDescription: { defaultMessage: 'Generated when left empty.' },
  scopesLabel: { defaultMessage: 'Scopes' },
  createSubmit: { defaultMessage: 'Create client' },
  creating: { defaultMessage: 'Creating…' },
  secretTitle: { defaultMessage: 'Client secret for {name}' },
  kindLabel: { defaultMessage: 'Client type' },
  redirectUrisLabel: { defaultMessage: 'Redirect URIs' },
  redirectUrisDescription: {
    defaultMessage:
      'Where the provider sends people back after sign-in. Matched exactly, apart from the port of a loopback URI.',
  },
  applicationTypeLabel: { defaultMessage: 'Application' },
  applicationTypeDescription: {
    defaultMessage:
      'Web apps need https redirect URIs; native apps may use localhost or a private-use scheme.',
  },
  typeWeb: { defaultMessage: 'Web' },
  typeNative: { defaultMessage: 'Native or desktop' },
  confidentialLabel: { defaultMessage: 'Client secret' },
  confidentialPlaceholder: { defaultMessage: 'Issue a client secret' },
  confidentialDescription: {
    defaultMessage:
      'Off for apps that cannot keep a secret, such as single-page or mobile apps. They authenticate with PKCE alone.',
  },
  skipConsentLabel: { defaultMessage: 'Consent' },
  skipConsentPlaceholder: { defaultMessage: 'Skip the consent screen' },
  skipConsentDescription: {
    defaultMessage:
      'Only for apps you run yourself: people are signed in without being asked what the app may read.',
  },
  editTitle: { defaultMessage: 'Edit {name}' },
  editSubmit: { defaultMessage: 'Save client' },
  saving: { defaultMessage: 'Saving…' },
  saved: { defaultMessage: '{name} saved' },
  actionEdit: { defaultMessage: 'Edit' },
  actionActivity: { defaultMessage: 'Activity' },
  colRedirects: { defaultMessage: 'Redirect URIs' },
  publicClient: { defaultMessage: 'Public client: it needs no secret.' },
  keyClient: { defaultMessage: 'Signs with its keys; there is no secret.' },
  keySourceLabel: { defaultMessage: 'Authentication' },
  keySourceSecret: { defaultMessage: 'Secret' },
  keySourceJwks: { defaultMessage: 'JWKS' },
  keySourceJwksUri: { defaultMessage: 'URL' },
  jwksLabel: { defaultMessage: 'JWK Set' },
  jwksInvalid: { defaultMessage: 'Not valid JSON.' },
  jwksUriLabel: { defaultMessage: 'JWKS URL' },
  jwksUriInvalid: { defaultMessage: 'Not an https URL.' },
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
