import { parseEnv } from '@henriquecarv/znv'
import * as z from 'zod'

import { createAuth } from '#lib/auth.js'
import { createVerifiedUser } from '#lib/users/create-user.js'
import { authPool } from '#pg/pool.js'

const config = parseEnv(process.env, {
  FIXTURES_USERNAME: z.string(),
  FIXTURES_PASSWORD: z.string(),
})

await createVerifiedUser(createAuth(authPool), authPool, {
  email: config.FIXTURES_USERNAME,
  password: config.FIXTURES_PASSWORD,
  name: 'Test User',
  role: 'admin',
})

await authPool.end()
