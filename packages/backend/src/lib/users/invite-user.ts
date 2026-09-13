import type { Pool } from 'pg'

import { INVITE } from '@rblocks/core/auth-actions'
import { ErrorCode } from '@rblocks/core/errors'
import { randomBytes } from 'node:crypto'

import { config } from '#config.js'
import { withAuthAction } from '#emails/auth-action.js'
import { enqueueSendEmail } from '#emails/enqueue.js'

import type { AppAuthInstance } from '../auth.js'
import type { RoleName } from '../permissions.js'

import { readAuthSettings } from '../auth-settings.js'

export interface InviteUserInput {
  email: string
  name: string
  role: RoleName
}

interface InvitedUser {
  id: string
  email: string
  name: string
}

/** A refused invitation step; `code` maps to the shared error catalogue. */
export class InviteError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message)
  }
}

const userExists = () =>
  new InviteError(
    ErrorCode.UserExists,
    'A user with this email address already exists',
  )
const notInvited = () =>
  new InviteError(
    ErrorCode.NotInvited,
    'Only pending invitations can be resent',
  )

const HOURS_PER_DAY = 24

function inviteExpiry() {
  return new Date(Date.now() + config.INVITE_TTL_HOURS * 3_600_000)
}

async function issueInviteLink(auth: AppAuthInstance, userId: string) {
  const token = randomBytes(24).toString('base64url')
  const { internalAdapter } = await auth.$context
  await internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`,
    value: userId,
    expiresAt: inviteExpiry(),
  })
  const callbackURL = encodeURIComponent(config.APP_URL)
  return withAuthAction(
    `${config.AUTH_ISSUER}/reset-password/${token}?callbackURL=${callbackURL}`,
    INVITE,
  )
}

async function sendInvite(
  auth: AppAuthInstance,
  pool: Pool,
  user: InvitedUser,
) {
  await pool.query('select app_private.consume_invite_tokens($1)', [user.id])
  const { passwordSignInEnabled } = await readAuthSettings(pool)
  const url = passwordSignInEnabled
    ? await issueInviteLink(auth, user.id)
    : withAuthAction(
        `${config.APP_URL}?callbackURL=${encodeURIComponent(config.APP_URL)}`,
        INVITE,
      )
  await enqueueSendEmail({
    to: user.email,
    userId: user.id,
    template: 'inviteUser',
    props: {
      userName: user.name,
      appName: config.APP_NAME,
      url,
      mode: passwordSignInEnabled ? 'password' : 'sso',
      expiresInDays: Math.ceil(config.INVITE_TTL_HOURS / HOURS_PER_DAY),
    },
  })
}

export async function inviteUser(
  auth: AppAuthInstance,
  pool: Pool,
  input: InviteUserInput,
) {
  const { internalAdapter } = await auth.$context
  if (await internalAdapter.findUserByEmail(input.email)) {
    throw userExists()
  }
  // Concurrent invites both pass the check above; the loser gets a unique
  // violation, which reads as the same conflict.
  const { user } = await auth.api
    .createUser({
      body: { email: input.email, name: input.name, role: input.role },
    })
    .catch(async (error: unknown) => {
      if (await internalAdapter.findUserByEmail(input.email)) throw userExists()
      throw error
    })
  await sendInvite(auth, pool, user)
  return { userId: user.id }
}

export async function resendInvite(
  auth: AppAuthInstance,
  pool: Pool,
  userId: string,
) {
  const { internalAdapter } = await auth.$context
  const user = await internalAdapter.findUserById(userId)
  if (!user) throw new Error('User not found')
  const { rowCount } = await pool.query(
    'select 1 from app_auth."account" where "userId" = $1 limit 1',
    [user.id],
  )
  if (rowCount) throw notInvited()
  await sendInvite(auth, pool, user)
  return { userId: user.id }
}
