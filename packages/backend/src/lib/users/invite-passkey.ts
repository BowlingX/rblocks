import type { AuthContext } from '@better-auth/core'
import type { PasskeyOptions } from '@better-auth/passkey'

import { getCurrentAdapter } from '@better-auth/core/context'
import { BASE_ERROR_CODES } from '@better-auth/core/error'
import { APIError } from 'better-auth/api'

import { banInForce } from '../permissions.js'

/** better-auth's identifier for reset tokens, which invitation links reuse. */
export const RESET_PASSWORD_PREFIX = 'reset-password:'

interface InvitedUser {
  id: string
  email: string
  name: string
  banned: boolean | null
  banExpires: Date | string | null
}

function invalidInvitation() {
  return APIError.from('BAD_REQUEST', BASE_ERROR_CODES.INVALID_TOKEN)
}

/** A reset token's verification, unless it was spent or has expired. */
export async function findLiveResetToken(
  context: AuthContext,
  token: string | null | undefined,
) {
  if (!token) return null
  const verification = await context.internalAdapter.findVerificationValue(
    `${RESET_PASSWORD_PREFIX}${token}`,
  )
  return verification && new Date(verification.expiresAt).getTime() > Date.now()
    ? verification
    : null
}

/** The user while their invitation is pending: not banned and no way to sign in yet. */
export async function findInvitee(context: AuthContext, userId: string) {
  const adapter = await getCurrentAdapter(context.adapter)
  const user = await adapter.findOne<InvitedUser>({
    model: 'user',
    where: [{ field: 'id', value: userId }],
  })
  if (!user || banInForce(user)) return null
  const byUser = [{ field: 'userId', value: user.id }]
  const [account, passkey] = await Promise.all([
    adapter.findOne({ model: 'account', where: byUser }),
    adapter.findOne({ model: 'passkey', where: byUser }),
  ])
  return account || passkey ? null : user
}

async function findInvitedUser(
  context: AuthContext,
  token: string | null | undefined,
) {
  const invite = await findLiveResetToken(context, token)
  return invite ? findInvitee(context, invite.value) : null
}

/**
 * Registers an invited user's first passkey without a session: the invitation
 * token travels as `context`. Storing the passkey spends the invitation (a
 * database trigger) and signs the user in when the client asks for `createSession`.
 */
export const invitePasskeyRegistration = {
  requireSession: false,
  async resolveUser({ ctx, context }) {
    const user = await findInvitedUser(ctx.context, context)
    if (!user) throw invalidInvitation()
    return { id: user.id, name: user.email, displayName: user.name }
  },
  async afterVerification({ ctx, user, context }) {
    if (!context) return
    const invited = await findInvitedUser(ctx.context, context)
    if (invited?.id !== user.id) throw invalidInvitation()
    const adapter = await getCurrentAdapter(ctx.context.adapter)
    await adapter.update({
      model: 'user',
      where: [{ field: 'id', value: user.id }],
      update: { emailVerified: true, updatedAt: new Date() },
    })
  },
} satisfies NonNullable<PasskeyOptions['registration']>
