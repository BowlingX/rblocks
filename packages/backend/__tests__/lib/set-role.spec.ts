import { describe, expect, test } from 'vitest'

import { setUserRoleByEmail } from '#lib/users/set-role.js'

import {
  createTestUser,
  getAuthPool,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

describe('setUserRoleByEmail', () => {
  test('changes the role and reports the previous one', async () => {
    const email = `${uniqueId('role')}@example.com`
    const user = await createTestUser(email)
    expect(await setUserRoleByEmail(getAuthPool(), email, 'admin')).toEqual({
      userId: user.id,
      previousRole: 'user',
    })
    const { rows } = await getAuthPool().query(
      `select role from "user" where id = $1`,
      [user.id],
    )
    expect(rows[0]?.role).toBe('admin')
  })

  test('leaves a machine client identity alone', async () => {
    const { createClientCredentialsClient } =
      await import('#lib/oauth-clients/create-client.js')
    const { clientId } = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('role-machine'),
    })
    expect(
      await setUserRoleByEmail(
        getAuthPool(),
        `${clientId}@machine.invalid`,
        'admin',
      ),
    ).toBeNull()
  })

  test('returns null for unknown emails', async () => {
    expect(
      await setUserRoleByEmail(getAuthPool(), 'nobody@example.com', 'user'),
    ).toBeNull()
  })
})
