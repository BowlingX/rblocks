import type { auth } from '../auth.js'
import type { RoleName } from '../permissions.js'

type BaseContext = Awaited<(typeof auth)['$context']>

export interface AppAuth {
  api: Pick<(typeof auth)['api'], 'createUser'>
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

export async function createVerifiedUser(
  auth: AppAuth,
  input: CreateUserInput,
): Promise<CreateUserResult> {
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
  return { userId: user.id, created: true }
}
