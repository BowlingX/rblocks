import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    gridLabel: { defaultMessage: 'Authorized apps' },
    colApp: { defaultMessage: 'App' },
    colAccess: { defaultMessage: 'Access' },
    colAuthorized: { defaultMessage: 'Authorized' },
    colLastUsed: { defaultMessage: 'Last used' },
    revoke: { defaultMessage: 'Revoke access' },
    confirmRevokeDescription: {
      defaultMessage:
        'It can no longer act on your behalf until you authorize it again.',
    },
    revoked: { defaultMessage: 'Access revoked' },
    revokeFailed: { defaultMessage: 'Revoking access failed' },
    loadFailed: { defaultMessage: 'Your authorized apps could not be loaded.' },
    empty: { defaultMessage: 'No apps can act on your behalf.' },
  }),
  appCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# app} other {# apps}}',
  }),
  confirmRevokeTitle: defineMessage<{ readonly app: MessageValue }>({
    defaultMessage: 'Revoke access for {app}?',
  }),
}
