import type { PgClient, PgExecutor } from 'postgraphile/@dataplan/pg'

import { sideEffectWithPgClient } from 'postgraphile/@dataplan/pg'
import { context, type Step } from 'postgraphile/grafast'

import type { AuditAction } from '#gql-types.js'
import type { Actor } from '#lib/pg-actor.js'

export type AdminServices = Pick<Grafast.Context, 'auth' | 'authPool'> & {
  /** The acting admin, for writes on the auth pool: it carries no session of its own. */
  actor: Actor | null
}

export type AdminAction<TIn, TOut> = (
  client: PgClient,
  input: TIn,
  services: AdminServices,
) => Promise<TOut>

export type WithAdmin = <TIn, TOut>(
  $input: Step<TIn>,
  run: AdminAction<TIn, TOut>,
) => Step<TOut>

/** Runs a mutation body on the request connection once `app_private.assert_permission('user_manage')` passed. */
export function createWithAdmin(executor: PgExecutor): WithAdmin {
  return ($input, run) =>
    sideEffectWithPgClient(
      executor,
      [$input, context()],
      async (client, [input, { auth, authPool }]) => {
        const { rows } = await client.query<{
          userId: string | null
          clientId: string | null
        }>({
          text: `select app_private.assert_permission('user_manage'),
                        app_public.current_user_id() as "userId",
                        app_public.current_client_id() as "clientId"`,
        })
        const { userId = null, clientId = null } = rows[0] ?? {}
        const actor = userId ? { userId, clientId } : null
        return run(client, input, { auth, authPool, actor })
      },
    )
}

export interface AuditTarget {
  userId?: string
  clientId?: string
  providerId?: string
  detail?: Record<string, unknown>
}

export function audit(
  client: PgClient,
  action: AuditAction,
  target: AuditTarget,
) {
  return client.query({
    text: 'select app_private.audit_admin($1, $2, $3, $4, $5)',
    values: [
      action,
      target.userId ?? null,
      target.clientId ?? null,
      target.providerId ?? null,
      target.detail ? JSON.stringify(target.detail) : null,
    ],
  })
}
