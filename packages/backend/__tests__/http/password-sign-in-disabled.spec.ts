import { AUTH_ACTION_PARAM, INVITE } from '@rblocks/core/auth-actions'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { updateAuthSettings } from '#lib/auth-settings.js'

import {
  createInvitee,
  createInviteToken,
  createTestUser,
  getAuthPool,
  getTestApp,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()

async function post(path: string, body: unknown) {
  return getTestApp().request(`/api/auth${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function openInviteLink(token: string) {
  const callbackURL = encodeURIComponent(
    `http://localhost:3000/rblocks/editor?${AUTH_ACTION_PARAM}=${INVITE}`,
  )
  const response = await getTestApp().request(
    `/api/auth/reset-password/${token}?callbackURL=${callbackURL}`,
  )
  expect(response.status).toBe(302)
  return new URL(response.headers.get('location')!).searchParams
}

async function seedProvider(providerId: string, enabled = true) {
  await getAuthPool().query(
    `insert into "ssoProvider" (id, issuer, "oidcConfig", "providerId", domain, "displayName", enabled)
     values ($1, $2, $3, $1, 'example.com', $1, $4)
     on conflict ("providerId") do update set enabled = excluded.enabled`,
    [
      providerId,
      `https://${providerId}.example.com`,
      JSON.stringify({
        issuer: `https://${providerId}.example.com`,
        clientId: 'c',
        clientSecret: 's',
        pkce: true,
      }),
      enabled,
    ],
  )
}

async function linkAdminTo(providerId: string) {
  const admin = await createTestUser(`${uniqueId('sso-admin')}@example.com`)
  await setUserRole(admin.id, 'admin')
  await getAuthPool().query(
    `insert into "account" (id, "accountId", "providerId", "userId", "createdAt", "updatedAt")
     values ($1, $1, $2, $3, now(), now())`,
    [uniqueId('acct'), providerId, admin.id],
  )
  return admin
}

describe('password sign-in switched off', () => {
  const providerId = uniqueId('idp')
  let email: string

  beforeEach(async () => {
    email = `${uniqueId('member')}@example.com`
    await createTestUser(email, 'test-password-123')
    await seedProvider(providerId)
    await linkAdminTo(providerId)
    await updateAuthSettings(getAuthPool(), { passwordSignInEnabled: false })
  })

  afterEach(async () => {
    await updateAuthSettings(getAuthPool(), { passwordSignInEnabled: true })
  })

  test('refuses email sign-in and password resets', async () => {
    const signIn = await post('/sign-in/email', {
      email,
      password: 'test-password-123',
    })
    expect(signIn.status).toBe(403)
    expect(await signIn.json()).toMatchObject({
      code: 'PASSWORD_SIGN_IN_DISABLED',
    })

    const reset = await post('/request-password-reset', {
      email,
      redirectTo: 'http://localhost:3000',
    })
    expect(reset.status).toBe(403)
  })

  test('an invitation link still reaches the invite screen with its token', async () => {
    const token = await createInviteToken((await createInvitee()).id)
    const params = await openInviteLink(token)
    expect(params.get(AUTH_ACTION_PARAM)).toBe(INVITE)
    expect(params.get('token')).toBe(token)
  })

  test('an expired invitation link reaches the invite screen as invalid', async () => {
    const token = await createInviteToken((await createInvitee()).id, -1000)
    const params = await openInviteLink(token)
    expect(params.get(AUTH_ACTION_PARAM)).toBe(INVITE)
    expect(params.get('error')).toBe('INVALID_TOKEN')
  })

  test('still answers session and provider requests', async () => {
    const session = await getTestApp().request('/api/auth/get-session')
    expect(session.status).toBe(200)

    const disabled = await post('/sign-in/sso', {
      providerId: 'missing',
      callbackURL: 'http://localhost:3000',
    })
    expect(disabled.status).toBe(403)
    expect(await disabled.json()).toMatchObject({ code: 'PROVIDER_DISABLED' })
  })

  test('comes back once the setting is switched on again', async () => {
    await updateAuthSettings(getAuthPool(), { passwordSignInEnabled: true })
    const signIn = await post('/sign-in/email', {
      email,
      password: 'test-password-123',
    })
    expect(signIn.status).toBe(200)
  })
})

describe('identity provider sign-in guard', () => {
  test('requires a provider id', async () => {
    const response = await post('/sign-in/sso', {
      email: 'x@example.com',
      callbackURL: 'http://localhost:3000',
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'PROVIDER_ID_REQUIRED',
    })
  })

  test('hides the plugin provider management routes', async () => {
    const response = await post('/sso/register', {
      providerId: 'x',
      issuer: 'https://x',
      domain: 'x',
    })
    expect(response.status).toBe(404)
  })

  test('hides the admin plugin user routes over HTTP', async () => {
    const response = await post('/admin/set-role', {
      userId: 'x',
      role: 'user',
    })
    expect(response.status).toBe(404)
  })

  test('hides the consent routes over HTTP', async () => {
    const response = await post('/oauth2/delete-consent', { id: 'x' })
    expect(response.status).toBe(404)
  })
})
