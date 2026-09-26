import type { Auth } from '../auth.js'
import type { RoleName } from '../permissions.js'
import type { Queryable } from '../pg-actor.js'

type BaseContext = Awaited<Auth['$context']>

export interface AppAuth {
  api: Pick<Auth['api'], 'createUser'>
  $context: Promise<{
    internalAdapter: Pick<
      BaseContext['internalAdapter'],
      'findUserByEmail' | 'updateUser'
    >
  }>
}

export interface CreateUserInput {
  email: string
  password: string
  role: RoleName
  name: string
}

export interface CreateUserResult {
  userId: string
  created: boolean
}

/** The CLI and fixtures path; audited without an actor. */
export async function createVerifiedUser(
  auth: AppAuth,
  pool: Queryable,
  input: CreateUserInput,
) {
  const ctx = await auth.$context
  const existing = await ctx.internalAdapter.findUserByEmail(input.email)
  if (existing) {
    return { userId: existing.user.id, created: false }
  }
  const { user } = await auth.api.createUser({
    body: {
      email: input.email,
      password: input.password,
      name: input.name,
      role: input.role,
    },
  })
  await ctx.internalAdapter.updateUser(user.id, { emailVerified: true })
  await pool.query(
    `select app_private.audit_admin('USER_CREATED', $1, null, null, $2::jsonb)`,
    [user.id, JSON.stringify({ role: input.role })],
  )
  return { userId: user.id, created: true }
}
