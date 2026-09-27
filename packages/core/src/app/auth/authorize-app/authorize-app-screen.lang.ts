import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Authorize application' },
  unknownClient: { defaultMessage: 'An unnamed application' },
  wantsAccess: {
    defaultMessage: '{name} wants to act on your behalf. It will be able to:',
  },
  wantsIdentity: {
    defaultMessage: '{name} wants to sign you in. It will be able to:',
  },
  scopeColumn: { defaultMessage: 'Requested access' },
  accessColumn: { defaultMessage: 'Access' },
  extrasHint: {
    defaultMessage: "Tick more now so {name} won't have to ask again.",
  },
  withheldHint: {
    defaultMessage: 'Your account does not have the permission to grant this.',
  },
  nothingGrantable: {
    defaultMessage:
      'Your account does not have the permissions this application asked for. Ask an administrator for access, then try again.',
  },
  redirectsTo: {
    defaultMessage: "After approval you'll continue on {host}.",
  },
  loopbackRedirect: {
    defaultMessage:
      'Hands access to an application running on your device. Continue only if you started this request yourself.',
  },
  scopeContentRead: { defaultMessage: 'Read your content and its structure' },
  scopeContentWrite: { defaultMessage: 'Create and change your content' },
  scopeContentReadPublished: { defaultMessage: 'Read published content' },
  scopeDocumentPublish: { defaultMessage: 'Publish documents' },
  scopePublishRead: { defaultMessage: 'Read publishing status and history' },
  scopeAuditRead: { defaultMessage: 'Read the audit log' },
  scopeAssetRead: { defaultMessage: 'Read your media library' },
  scopeAssetWrite: { defaultMessage: 'Upload and change media' },
  scopeUserManage: {
    defaultMessage: 'Manage users, roles and sign-in settings',
  },
  scopeOpenid: { defaultMessage: 'Confirm who you are' },
  scopeProfile: { defaultMessage: 'Read your name and picture' },
  scopeEmail: { defaultMessage: 'Read your email address' },
  scopeOfflineAccess: {
    defaultMessage: 'Stay connected without signing in again',
  },
})

export const scopeMessages: Record<
  string,
  (typeof messages)[keyof typeof messages]
> = {
  'content:read': messages.scopeContentRead,
  'content:write': messages.scopeContentWrite,
  'content:read_published': messages.scopeContentReadPublished,
  'document:publish': messages.scopeDocumentPublish,
  'publish:read': messages.scopePublishRead,
  'audit:read': messages.scopeAuditRead,
  'asset:read': messages.scopeAssetRead,
  'asset:write': messages.scopeAssetWrite,
  'user:manage': messages.scopeUserManage,
  offline_access: messages.scopeOfflineAccess,
  openid: messages.scopeOpenid,
  profile: messages.scopeProfile,
  email: messages.scopeEmail,
}
