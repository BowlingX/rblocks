import { parseEnv } from '@henriquecarv/znv'
import { testUtils } from 'better-auth/plugins'
import { z } from 'zod'

import { createAuth } from '#lib/auth.js'
import { authPool } from '#pg/pool.js'

export const config = parseEnv(process.env, {
  FIXTURES_USERNAME: z.string(),
  FIXTURES_PASSWORD: z.string(),
})

const auth = createAuth(authPool, { plugins: [testUtils()] })
const ctx = await auth.$context

const existing = await ctx.internalAdapter.findUserByEmail(
  config.FIXTURES_USERNAME,
)

if (!existing) {
  const bootstrap = ctx.test.createUser({ role: 'admin' })
  await ctx.test.saveUser(bootstrap)

  try {
    const headers = await ctx.test.getAuthHeaders({ userId: bootstrap.id })

    const { user } = await auth.api.createUser({
      body: {
        email: config.FIXTURES_USERNAME,
        password: config.FIXTURES_PASSWORD,
        name: 'Test User',
        role: 'admin',
      },
      headers,
    })

    await ctx.internalAdapter.updateUser(user.id, { emailVerified: true })
  } finally {
    await ctx.test.deleteUser(bootstrap.id)
  }
}

await authPool.end()
