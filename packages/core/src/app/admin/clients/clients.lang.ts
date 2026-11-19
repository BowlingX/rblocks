import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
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
    kindResourceServer: { defaultMessage: 'Resource server' },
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
    sessionHandoffLabel: { defaultMessage: 'Session handoff' },
    sessionHandoffPlaceholder: {
      defaultMessage: 'Sign the app in to its web views',
    },
    sessionHandoffDescription: {
      defaultMessage:
        'The app trades its access token for a session in the web views it opens, as the native editor does.',
    },
    skipConsentLabel: { defaultMessage: 'Consent' },
    skipConsentPlaceholder: { defaultMessage: 'Skip the consent screen' },
    skipConsentDescription: {
      defaultMessage:
        'Only for apps you run yourself: people are signed in without being asked what the app may read.',
    },
    editSubmit: { defaultMessage: 'Save client' },
    saving: { defaultMessage: 'Saving…' },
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
    confirmRotateDescription: {
      defaultMessage:
        'The current secret stops working immediately; you get the new one once.',
    },
    confirmDeleteDescription: {
      defaultMessage:
        'Its tokens and consents are revoked. Connectors have to register again.',
    },
    failed: { defaultMessage: 'The change could not be applied' },
  }),
  clientCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# client} other {# clients}}',
  }),
  secretTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Client secret for {name}',
  }),
  editTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Edit {name}',
  }),
  saved: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} saved',
  }),
  secretRotated: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'New secret issued for {name}',
  }),
  enabled: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} enabled',
  }),
  disabled: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} disabled',
  }),
  deleted: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} deleted',
  }),
  confirmRotateTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Rotate the secret of {name}?',
  }),
  confirmDeleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete {name}?',
  }),
}
