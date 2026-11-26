import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    gridLabel: { defaultMessage: 'Audit log' },
    empty: { defaultMessage: 'No activity matches' },
    colWhen: { defaultMessage: 'When' },
    colActor: { defaultMessage: 'Who' },
    colKind: { defaultMessage: 'Type' },
    colAction: { defaultMessage: 'Action' },
    colTarget: { defaultMessage: 'Target' },
    system: { defaultMessage: 'System' },
    folder: { defaultMessage: 'Folder' },
    draft: { defaultMessage: 'Draft' },
    draftHint: { defaultMessage: 'Not published yet' },
    filterKind: { defaultMessage: 'Filter by type' },
    filterAction: { defaultMessage: 'Filter by action' },
    filterActor: { defaultMessage: 'Filter by actor' },
    actorMachine: { defaultMessage: 'Machine client' },
    filterFrom: { defaultMessage: 'From' },
    filterTo: { defaultMessage: 'To' },
    allKinds: { defaultMessage: 'All types' },
    allActions: { defaultMessage: 'All actions' },
    anyActor: { defaultMessage: 'Anyone' },
    kindPage: { defaultMessage: 'Page' },
    kindSymbol: { defaultMessage: 'Symbol' },
    kindCollectionItem: { defaultMessage: 'Collection item' },
    kindVariant: { defaultMessage: 'Variant' },
    kindTemplate: { defaultMessage: 'Template' },
    kindAsset: { defaultMessage: 'Asset' },
    kindPublish: { defaultMessage: 'Publish' },
    kindUser: { defaultMessage: 'User' },
    kindOauthClient: { defaultMessage: 'OAuth client' },
    kindIdentityProvider: { defaultMessage: 'Identity provider' },
    kindAuthSettings: { defaultMessage: 'Login settings' },
    actionCreated: { defaultMessage: 'Created' },
    actionUpdated: { defaultMessage: 'Updated' },
    actionMoved: { defaultMessage: 'Moved' },
    actionRenamed: { defaultMessage: 'Renamed' },
    actionDeleted: { defaultMessage: 'Deleted' },
    actionUploaded: { defaultMessage: 'Uploaded' },
    actionPublished: { defaultMessage: 'Published' },
    actionUnpublished: { defaultMessage: 'Unpublished' },
    actionPublishApplied: { defaultMessage: 'Publish applied' },
    actionPublishFailed: { defaultMessage: 'Publish failed' },
    actionInvited: { defaultMessage: 'Invited' },
    actionInviteResent: { defaultMessage: 'Invitation resent' },
    actionInviteRevoked: { defaultMessage: 'Invitation revoked' },
    actionRoleChanged: { defaultMessage: 'Role changed' },
    actionBanned: { defaultMessage: 'Banned' },
    actionUnbanned: { defaultMessage: 'Ban lifted' },
    actionSessionsRevoked: { defaultMessage: 'Signed out everywhere' },
    actionSecretRotated: { defaultMessage: 'Secret rotated' },
    actionConsentGranted: { defaultMessage: 'Access granted' },
    actionConsentRevoked: { defaultMessage: 'Access revoked' },
    actionRestored: { defaultMessage: 'Restored' },
    actionPurged: { defaultMessage: 'Deleted permanently' },
    actionReplaced: { defaultMessage: 'File replaced' },
    showChanges: { defaultMessage: 'Show changes' },
    detailTitle: { defaultMessage: 'Publish changes' },
    detailNoComment: { defaultMessage: 'No publish comment' },
    detailChange: { defaultMessage: 'Changed content' },
    detailContributors: { defaultMessage: 'Contributors' },
    detailNoDiffs: {
      defaultMessage: 'This publish carried no content changes.',
    },
    detailUnavailable: {
      defaultMessage: 'The details of this publish are no longer available.',
    },
    detailToolbar: { defaultMessage: 'Diff tools' },
    detailSummary: { defaultMessage: 'Publish summary' },
    untitled: { defaultMessage: 'Untitled' },
  }),
  detailSearchChanges: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: 'Search {count, plural, one {# change} other {# changes}}',
  }),
  eventCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# event} other {# events}}',
  }),
  detailCounts: defineMessage<{
    readonly applied: MessageValue
    readonly failed: MessageValue
    readonly skipped: MessageValue
    readonly total: number | bigint
  }>({
    defaultMessage:
      '{applied} applied, {failed} failed, {skipped} skipped of {total, plural, one {# operation} other {# operations}}',
  }),
  detailTreeChanges: defineMessage<{
    readonly added: MessageValue
    readonly deleted: MessageValue
    readonly moved: MessageValue
    readonly renamed: MessageValue
    readonly updated: MessageValue
  }>({
    defaultMessage:
      '{added} added, {moved} moved, {renamed} renamed, {updated} updated, {deleted} deleted',
  }),
  nameWithVariant: defineMessage<{
    readonly name: MessageValue
    readonly variant: MessageValue
  }>({ defaultMessage: '{name} · {variant}' }),
}
