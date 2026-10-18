import type { Pool } from 'pg'
import type { Step } from 'postgraphile/grafast'

import type { AppAuthInstance } from '#lib/auth.js'
import type { RoleName, SERVICE_ROLE } from '#lib/permissions.js'

export type SessionRole = RoleName | typeof SERVICE_ROLE

// Not grafast's FieldArgs<TArgs>: its `$arg` sugar properties make it
// unassignable from the untyped FieldArgs the plans map provides.
export interface TypedFieldArgs<TArgs> {
  getRaw<TKey extends keyof TArgs & string>(path: TKey): Step<TArgs[TKey]>
}

export interface AppPgSettings extends Record<string, string | undefined> {
  role?: string
  'jwt.claims.user_id'?: string
  /** Bearers cannot exercise first-party account privileges, even without an OAuth client. */
  'jwt.claims.credential_kind'?: 'session' | 'bearer'
  'jwt.claims.email'?: string
  'jwt.claims.name'?: string
  'jwt.claims.role'?: SessionRole
  'jwt.claims.permissions'?: string
  /** OAuth client acting on the user's behalf, absent for first-party sessions. */
  'jwt.claims.client_id'?: string
  /** `BearerIdentity.grantable` as scopes; bearer requests only. */
  'jwt.claims.grantable_scopes'?: string
}

declare global {
  namespace Grafast {
    interface Context {
      requestOrigin?: string | null
      auth: AppAuthInstance
      authPool: Pool
    }
  }
}
