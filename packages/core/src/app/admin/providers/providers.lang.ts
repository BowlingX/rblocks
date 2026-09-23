import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  providerCount: {
    defaultMessage:
      '{count, plural, one {# identity provider} other {# identity providers}}',
  },
  gridLabel: { defaultMessage: 'Identity providers' },
  emptyTitle: { defaultMessage: 'No identity providers' },
  emptyDescription: {
    defaultMessage:
      'Connect Google or any OpenID Connect provider so people can sign in with their organisation account.',
  },
  add: { defaultMessage: 'Add provider' },
  colName: { defaultMessage: 'Name' },
  colProviderId: { defaultMessage: 'Provider id' },
  colIssuer: { defaultMessage: 'Issuer' },
  colStatus: { defaultMessage: 'Status' },
  colDomains: { defaultMessage: 'Allowed domains' },
  colMapping: { defaultMessage: 'Role mapping' },
  anyDomain: { defaultMessage: 'Any domain' },
  noMapping: { defaultMessage: 'Manual roles' },
  mappingSummary: {
    defaultMessage: '{count, plural, one {# rule} other {# rules}} on {claim}',
  },
  actionEdit: { defaultMessage: 'Edit' },
  actionEnable: { defaultMessage: 'Enable' },
  actionDisable: { defaultMessage: 'Disable' },
  actionDelete: { defaultMessage: 'Delete' },
  createTitle: { defaultMessage: 'Add identity provider' },
  editTitle: { defaultMessage: 'Edit {name}' },
  fromTemplate: { defaultMessage: 'From template' },
  displayNameLabel: { defaultMessage: 'Name' },
  displayNameDescription: { defaultMessage: 'Shown on the sign-in button.' },
  providerIdLabel: { defaultMessage: 'Provider id' },
  providerIdDescription: {
    defaultMessage:
      'Lowercase letters, digits and dashes. Part of the callback URL, so it cannot change later.',
  },
  issuerLabel: { defaultMessage: 'Issuer URL' },
  issuerDescription: {
    defaultMessage:
      'Endpoints are read from the issuer\u2019s discovery document.',
  },
  clientIdLabel: { defaultMessage: 'Client id' },
  clientSecretLabel: { defaultMessage: 'Client secret' },
  clientSecretDescription: {
    defaultMessage: 'Leave empty to keep the stored secret.',
  },
  scopesLabel: { defaultMessage: 'Scopes' },
  allowedDomainsLabel: { defaultMessage: 'Allowed email domains' },
  allowedDomainsDescription: {
    defaultMessage:
      'Only accounts with these email domains may sign in. Empty allows any domain.',
  },
  roleMappingLabel: { defaultMessage: 'Role mapping' },
  roleMappingDescription: {
    defaultMessage:
      'Sets the role from an ID token claim on every sign-in through this provider. Best used as the only sign-in method.',
  },
  claimLabel: { defaultMessage: 'Claim' },
  claimPlaceholder: { defaultMessage: 'e.g. groups' },
  rulesLabel: { defaultMessage: 'Rules' },
  ruleValue: { defaultMessage: 'Claim value' },
  ruleRole: { defaultMessage: 'Role' },
  defaultRoleLabel: { defaultMessage: 'Role when nothing matches' },
  defaultRoleDescription: {
    defaultMessage: 'Leave empty to keep the current role.',
  },
  pkceLabel: { defaultMessage: 'Use PKCE' },
  enabledLabel: { defaultMessage: 'Enabled' },
  endpointsTitle: { defaultMessage: 'Endpoints' },
  claimRequired: {
    defaultMessage: 'Name the claim the role mapping rules read.',
  },
  discoveryEndpoint: { defaultMessage: 'Discovery document' },
  callbackUrl: { defaultMessage: 'Callback URL to register at the provider' },
  save: { defaultMessage: 'Save provider' },
  saving: { defaultMessage: 'Saving…' },
  saved: { defaultMessage: 'Provider saved' },
  confirmDeleteTitle: { defaultMessage: 'Delete {name}?' },
  confirmDeleteDescription: {
    defaultMessage:
      'Accounts linked through this provider lose that sign-in method.',
  },
  deleted: { defaultMessage: '{name} deleted' },
  enabled: { defaultMessage: '{name} enabled' },
  disabled: { defaultMessage: '{name} disabled' },
  failed: { defaultMessage: 'The change could not be applied' },
})
