import { INVITE } from '@rblocks/core/auth-actions'
import { ErrorCode } from '@rblocks/core/errors'
import { afterAll, describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'
import { inviteUser, resendInvite } from '#lib/users/invite-user.js'
import { releaseWorkerUtils } from '#worker/utils.js'

import {
  createInviteToken,
  createTestUser,
  getAuthPool,
  getTestAuth,
  resetPasswordWithToken,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()

afterAll(async () => {
  await releaseWorkerUtils()
})

interface InviteJob {
  template: string
  to: string
  props: { url: string; userName: string }
}

async function inviteJobsFor(email: string) {
  const { rows } = await getDbPool().query<{ payload: InviteJob }>(
    `select jobs.payload from graphile_worker._private_jobs as jobs
     join graphile_worker._private_tasks as tasks on tasks.id = jobs.task_id
     where tasks.identifier = 'sendEmail' and jobs.payload->>'to' = $1
     order by jobs.id`,
    [email],
  )
  return rows.map((row) => row.payload)
}

function tokenFrom(url: string) {
  return new URL(url).pathname.split('/').at(-1)!
}

describe('inviteUser', () => {
  test('creates a user without a password and mails a set-up link', async () => {
    const email = `${uniqueId('invitee')}@example.com`
    const { userId } = await inviteUser(getTestAuth(), getAuthPool(), {
      email,
      name: 'Invitee',
      role: 'publisher',
    })

    const { rows } = await getAuthPool().query(
      `select u.role, u."emailVerified", (select count(*)::int from "account" a where a."userId" = u.id) as accounts
       from "user" u where u.id = $1`,
      [userId],
    )
    expect(rows[0]).toEqual({
      role: 'publisher',
      emailVerified: false,
      accounts: 0,
    })

    const [job] = await inviteJobsFor(email)
    expect(job).toMatchObject({
      template: 'inviteUser',
      props: { userName: 'Invitee' },
    })
    const link = new URL(job!.props.url)
    expect(link.pathname).toMatch(
      /\/api\/auth\/reset-password\/[A-Za-z0-9_-]+$/u,
    )
    const callback = new URL(link.searchParams.get('callbackURL')!)
    expect(callback.searchParams.get('auth-action')).toBe(INVITE)
  })

  test('the link sets a password, verifies the email and signs the user in', async () => {
    const email = `${uniqueId('invitee')}@example.com`
    const { userId } = await inviteUser(getTestAuth(), getAuthPool(), {
      email,
      name: 'Invitee',
      role: 'user',
    })
    const [job] = await inviteJobsFor(email)
    const token = tokenFrom(job!.props.url)

    const reset = await resetPasswordWithToken(token)
    expect(reset.status).toBe(200)

    const session = await getTestAuth().api.signInEmail({
      body: { email, password: 'chosen-password-123' },
    })
    expect(session.user.id).toBe(userId)
    const { rows } = await getAuthPool().query(
      `select "emailVerified" from "user" where id = $1`,
      [userId],
    )
    expect(rows[0]?.emailVerified).toBe(true)
  })

  test('a password set through any other link voids the invitation', async () => {
    const email = `${uniqueId('invitee')}@example.com`
    const { userId } = await inviteUser(getTestAuth(), getAuthPool(), {
      email,
      name: 'Invitee',
      role: 'user',
    })
    const [job] = await inviteJobsFor(email)
    const resetToken = await createInviteToken(userId)

    expect((await resetPasswordWithToken(resetToken)).status).toBe(200)
    expect(
      (await resetPasswordWithToken(tokenFrom(job!.props.url))).status,
    ).toBe(400)
  })

  test('refuses an existing email', async () => {
    const email = `${uniqueId('existing')}@example.com`
    await createTestUser(email)
    await expect(
      inviteUser(getTestAuth(), getAuthPool(), {
        email,
        name: 'X',
        role: 'user',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.UserExists })
  })

  test('never mails a set-up link to a machine client identity', async () => {
    const { createClientCredentialsClient } =
      await import('#lib/oauth-clients/create-client.js')
    const { clientId } = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('invite-machine'),
    })
    await expect(
      resendInvite(getTestAuth(), getAuthPool(), clientId),
    ).rejects.toThrow('User not found')
    expect(await inviteJobsFor(`${clientId}@machine.invalid`)).toEqual([])
  })

  test('resending replaces the previous link', async () => {
    const email = `${uniqueId('invitee')}@example.com`
    const { userId } = await inviteUser(getTestAuth(), getAuthPool(), {
      email,
      name: 'Invitee',
      role: 'user',
    })
    await resendInvite(getTestAuth(), getAuthPool(), userId)

    const jobs = await inviteJobsFor(email)
    expect(jobs).toHaveLength(2)
    const { rows } = await getAuthPool().query(
      `select identifier from "verification" where value = $1 and identifier like 'reset-password:%'`,
      [userId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.identifier).toBe(
      `reset-password:${tokenFrom(jobs[1]!.props.url)}`,
    )
  })

  test('still sends a set-up link while password sign-in is off', async () => {
    const providerId = uniqueId('idp')
    await getAuthPool().query(
      `insert into "ssoProvider" (id, issuer, "oidcConfig", "providerId", domain, "displayName")
       values ($1, 'https://idp.example.com', '{}', $1, 'example.com', $1)`,
      [providerId],
    )
    const admin = await createTestUser(`${uniqueId('admin')}@example.com`)
    await setUserRole(admin.id, 'admin')
    await getAuthPool().query(
      `insert into "account" (id, "accountId", "providerId", "userId", "createdAt", "updatedAt")
       values ($1, $1, $2, $3, now(), now())`,
      [uniqueId('acct'), providerId, admin.id],
    )
    await updateAuthSettings(getAuthPool(), { passwordSignInEnabled: false })
    try {
      const email = `${uniqueId('invitee')}@example.com`
      const { userId } = await inviteUser(getTestAuth(), getAuthPool(), {
        email,
        name: 'Invitee',
        role: 'user',
      })
      const [job] = await inviteJobsFor(email)
      const { rows } = await getAuthPool().query(
        `select 1 from "verification" where identifier = $1 and value = $2`,
        [`reset-password:${tokenFrom(job!.props.url)}`, userId],
      )
      expect(rows).toHaveLength(1)
    } finally {
      await updateAuthSettings(getAuthPool(), { passwordSignInEnabled: true })
    }
  })
})
