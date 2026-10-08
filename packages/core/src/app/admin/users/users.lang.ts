import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    searchPlaceholder: { defaultMessage: 'Search users…' },
    searchLabel: { defaultMessage: 'Search users by name or email' },
    gridLabel: { defaultMessage: 'Users' },
    empty: { defaultMessage: 'No users match' },
    colUser: { defaultMessage: 'User' },
    colRole: { defaultMessage: 'Role' },
    colStatus: { defaultMessage: 'Status' },
    colProviders: { defaultMessage: 'Sign-in' },
    colLastSeen: { defaultMessage: 'Last seen' },
    colCreated: { defaultMessage: 'Created' },
    password: { defaultMessage: 'Password' },
    roleUser: { defaultMessage: 'User' },
    rolePublisher: { defaultMessage: 'Publisher' },
    roleAdmin: { defaultMessage: 'Admin' },
    statusActive: { defaultMessage: 'Active' },
    statusInvited: { defaultMessage: 'Invited' },
    statusInviteExpired: { defaultMessage: 'Invite expired' },
    statusBanned: { defaultMessage: 'Banned' },
    invite: { defaultMessage: 'Invite user' },
    inviteTitle: { defaultMessage: 'Invite a user' },
    inviteSubmit: { defaultMessage: 'Send invitation' },
    inviteSending: { defaultMessage: 'Sending…' },
    emailLabel: { defaultMessage: 'Email address' },
    nameLabel: { defaultMessage: 'Name' },
    nameDescription: {
      defaultMessage: 'Defaults to the part of the email before the @.',
    },
    roleLabel: { defaultMessage: 'Role' },
    actionChangeRole: { defaultMessage: 'Change role' },
    actionActivity: { defaultMessage: 'Activity' },
    actionBan: { defaultMessage: 'Ban' },
    actionUnban: { defaultMessage: 'Lift ban' },
    actionRevokeSessions: { defaultMessage: 'Sign out everywhere' },
    actionResendInvite: { defaultMessage: 'Resend invitation' },
    actionRevokeInvite: { defaultMessage: 'Revoke invitation' },
    actionDelete: { defaultMessage: 'Delete' },
    changeRoleSubmit: { defaultMessage: 'Change role' },
    banReasonLabel: { defaultMessage: 'Reason' },
    banReasonDescription: {
      defaultMessage: 'Shown to other administrators only.',
    },
    banExpiresLabel: { defaultMessage: 'Lift automatically on' },
    banExpiresDescription: {
      defaultMessage: 'Leave empty for a permanent ban.',
    },
    banSubmit: { defaultMessage: 'Ban user' },
    confirmUnbanDescription: {
      defaultMessage: 'They can sign in again right away.',
    },
    confirmRevokeSessionsDescription: {
      defaultMessage:
        'Every open session and connected application token stops working.',
    },
    confirmResendDescription: {
      defaultMessage: 'The previous link stops working.',
    },
    confirmRevokeInviteDescription: {
      defaultMessage:
        'The account is removed; you can invite the address again later.',
    },
    confirmDeleteDescription: {
      defaultMessage:
        'The account, its sessions and passkeys are removed permanently. Content they created stays.',
    },
    failed: { defaultMessage: 'The change could not be applied' },
  }),
  userCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# user} other {# users}}',
  }),
  inviteSent: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage: 'Invitation sent to {email}',
  }),
  changeRoleTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Change role of {name}',
  }),
  banTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Ban {name}',
  }),
  confirmUnbanTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Lift the ban on {name}?',
  }),
  confirmRevokeSessionsTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Sign {name} out everywhere?',
  }),
  confirmResendTitle: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage: 'Resend the invitation to {email}?',
  }),
  confirmRevokeInviteTitle: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage: 'Revoke the invitation for {email}?',
  }),
  confirmDeleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete {name}?',
  }),
  roleChanged: defineMessage<{
    readonly name: MessageValue
    readonly role: MessageValue
  }>({
    defaultMessage: 'Role of {name} changed to {role}',
  }),
  userBanned: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} banned',
  }),
  userUnbanned: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Ban on {name} lifted',
  }),
  sessionsRevoked: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} signed out everywhere',
  }),
  inviteResent: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage: 'Invitation resent to {email}',
  }),
  inviteRevoked: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage: 'Invitation for {email} revoked',
  }),
  userDeleted: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} deleted',
  }),
}
