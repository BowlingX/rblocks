import type { IntlShape, MessageDescriptor } from 'react-intl'

import type { ManagedUserRowFragment } from '#gql/graphql.js'
import type { BadgeProps } from '#ui/badge'

import { ROLE_NAMES } from '#auth-actions'
import { field } from '#schema'

import { messages } from './users.lang.js'

type Status = NonNullable<ManagedUserRowFragment['status']>
type Role = NonNullable<ManagedUserRowFragment['role']>

export const roleMessages: Record<Role, MessageDescriptor> = {
  user: messages.roleUser,
  publisher: messages.rolePublisher,
  admin: messages.roleAdmin,
}

export const statusMessages: Record<Status, MessageDescriptor> = {
  active: messages.statusActive,
  invited: messages.statusInvited,
  invite_expired: messages.statusInviteExpired,
  banned: messages.statusBanned,
}

export const statusVariants: Record<Status, BadgeProps['variant']> = {
  active: 'success',
  invited: 'info',
  invite_expired: 'warning',
  banned: 'destructive',
}

/** Tinted red text fails contrast at badge size; the ban reads as an opaque pill instead. */
export function roleOptions(intl: IntlShape) {
  return ROLE_NAMES.map((role) => ({
    value: role,
    label: intl.formatMessage(roleMessages[role]),
  }))
}

export function roleField(intl: IntlShape) {
  return field.enum({
    label: intl.formatMessage(messages.roleLabel),
    options: roleOptions(intl),
  })
}

export function isPendingInvite(user: ManagedUserRowFragment) {
  return user.status === 'invited' || user.status === 'invite_expired'
}

export const userName = (user: ManagedUserRowFragment) => user.name

export const userRowId = (user: ManagedUserRowFragment) => user.rowId
