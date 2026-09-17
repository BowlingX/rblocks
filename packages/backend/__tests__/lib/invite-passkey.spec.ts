import type { GenericEndpointContext } from '@better-auth/core'

import { describe, expect, test } from 'vitest'

import { invitePasskeyRegistration } from '#lib/users/invite-passkey.js'

import {
  createInvitee,
  createInviteToken,
  createTestUser,
  getAuthPool,
  getTestApp,
  getTestAuth,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

type VerificationArgs = Parameters<
  typeof invitePasskeyRegistration.afterVerification
>[0]

function registerOptions(context?: string) {
  const query = context ? `?context=${encodeURIComponent(context)}` : ''
  return getTestApp().request(
    `/api/auth/passkey/generate-register-options${query}`,
  )
}

async function afterVerification(
  user: { id: string; email: string },
  token: string,
) {
  const context = await getTestAuth().$context
  return invitePasskeyRegistration.afterVerification({
    ctx: { context } as unknown as GenericEndpointContext,
    user: { id: user.id, name: user.email },
    context: token,
  } as VerificationArgs)
}

describe('passkey registration from an invitation', () => {
  test('offers registration options to an invited user without a session', async () => {
    const user = await createInvitee()
    const response = await registerOptions(await createInviteToken(user.id))

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      user: { name: user.email },
    })
  })

  test('refuses a missing or expired invitation and users who can already sign in', async () => {
    const user = await createInvitee()
    const member = await createTestUser(`${uniqueId('member')}@example.com`)

    for (const context of [
      undefined,
      await createInviteToken(user.id, -1_000),
      await createInviteToken(member.id),
    ]) {
      const response = await registerOptions(context)
      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ code: 'INVALID_TOKEN' })
    }
  })

  test('verifies the email, and a stored passkey spends the invitation', async () => {
    const user = await createInvitee()
    const token = await createInviteToken(user.id)

    await afterVerification(user, token)
    const { rows } = await getAuthPool().query<{ emailVerified: boolean }>(
      `select "emailVerified" from "user" where id = $1`,
      [user.id],
    )
    expect(rows[0]?.emailVerified).toBe(true)

    await getAuthPool().query(
      `insert into "passkey" (id, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp", "createdAt")
       values ($1, 'pk', $2, $1, 0, 'singleDevice', false, now())`,
      [uniqueId('passkey'), user.id],
    )
    await expect(afterVerification(user, token)).rejects.toMatchObject({
      body: { code: 'INVALID_TOKEN' },
    })
  })
})
