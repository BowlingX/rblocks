import { describe, expect, test } from 'vitest'

import { createVerifiedUser } from '#lib/users/create-user.js'

import { getAuthPool, getTestAuth, setup, uniqueId } from '../helpers/utils.js'

setup()

function uniqueEmail(prefix: string): string {
  return `${uniqueId(prefix)}@example.com`
}

async function creationAudit(userId: string) {
  const { rows } = await getAuthPool().query<{
    user_id: string | null
    detail: Record<string, unknown>
  }>(
    `select al.user_id, d.detail
     from app_public.audit_log al
     join app_public.audit_admin_detail d on d.audit_id = al.id
     where al.action = 'USER_CREATED' and d.target_user_id = $1`,
    [userId],
  )
  return rows
}

describe('createVerifiedUser', () => {
  test('creates a verified user with the requested role', async () => {
    const email = uniqueEmail('cli-user')

    const result = await createVerifiedUser(getTestAuth(), getAuthPool(), {
      email,
      password: 'cli-password-123',
      role: 'publisher',
      name: 'CLI User',
    })

    expect(result.created).toBe(true)

    const { rows } = await getAuthPool().query(
      `select id, role, "emailVerified", name from "user" where email = $1`,
      [email],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toBe(result.userId)
    expect(rows[0].role).toBe('publisher')
    expect(rows[0].emailVerified).toBe(true)
    expect(rows[0].name).toBe('CLI User')

    const session = await getTestAuth().api.signInEmail({
      body: { email, password: 'cli-password-123' },
    })
    expect(session.user.id).toBe(result.userId)

    expect(await creationAudit(result.userId)).toEqual([
      {
        user_id: null,
        detail: { role: 'publisher', email, name: 'CLI User' },
      },
    ])
  })

  test('returns created=false for an existing email and changes nothing', async () => {
    const email = uniqueEmail('cli-user-existing')

    const first = await createVerifiedUser(getTestAuth(), getAuthPool(), {
      email,
      password: 'cli-password-123',
      role: 'user',
      name: 'First',
    })
    const second = await createVerifiedUser(getTestAuth(), getAuthPool(), {
      email,
      password: 'other-password-123',
      role: 'admin',
      name: 'Second',
    })

    expect(first.created).toBe(true)
    expect(second.created).toBe(false)
    expect(second.userId).toBe(first.userId)

    const { rows } = await getAuthPool().query(
      `select role, name from "user" where email = $1`,
      [email],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].role).toBe('user')
    expect(rows[0].name).toBe('First')
    expect(await creationAudit(first.userId)).toHaveLength(1)
  })
})
