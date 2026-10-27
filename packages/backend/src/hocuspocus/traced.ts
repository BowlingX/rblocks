import type { HookName, HookPayloadByName } from '@hocuspocus/server'

import { SkipFurtherHooksError } from '@hocuspocus/common'
import { Hocuspocus } from '@hocuspocus/server'
import { createOutageLog } from '@rblocks/core/logger'
import { withSpan } from '@rblocks/core/observability'

const TRACED_HOOKS = new Set<HookName>([
  'onLoadDocument',
  'afterLoadDocument',
  'onStoreDocument',
  'afterStoreDocument',
  'afterUnloadDocument',
])

const UNAWAITED_HOOKS = new Set<HookName>([
  'onChange',
  'onAwarenessUpdate',
  'beforeBroadcastStateless',
])

const documentNameOf = (payload: unknown) =>
  String((payload as { documentName?: unknown }).documentName ?? '')

async function traced<T>(
  name: HookName,
  payload: unknown,
  run: () => Promise<T>,
) {
  const outcome = await withSpan(
    `rblocks.collaboration.${name}`,
    { 'rblocks.collaboration.document': documentNameOf(payload) },
    async (span) => {
      try {
        return { value: await run() }
      } catch (error) {
        if (!(error instanceof SkipFurtherHooksError)) throw error
        span.setAttribute('rblocks.collaboration.skipped', true)
        return { skipped: error }
      }
    },
  )
  if ('skipped' in outcome) throw outcome.skipped
  return outcome.value
}

/**
 * Hocuspocus with a span around the document lifecycle hooks, so the
 * PostgreSQL and Redis work of loading, storing and unloading a document is
 * traced although collaboration messages arrive outside any request span. A
 * hook skipped with `SkipFurtherHooksError`, such as a store another instance
 * holds the lock for, is marked `rblocks.collaboration.skipped` instead of
 * failing. Hocuspocus awaits none of the hooks that publish changes, so their
 * failures are logged here instead of becoming unhandled rejections that end
 * the process.
 */
export class TracedHocuspocus<Context = unknown> extends Hocuspocus<Context> {
  readonly #unawaitedFailures = new Map(
    [...UNAWAITED_HOOKS].map((name) => [
      name,
      createOutageLog(
        'error',
        { component: 'collaboration', hook: name },
        'A collaboration hook failed; other instances may miss changes, later failures are not logged until it succeeds',
      ),
    ]),
  )

  override hooks<T extends HookName>(
    name: T,
    payload: HookPayloadByName<Context>[T],
    callback: Parameters<Hocuspocus<Context>['hooks']>[2] = null,
  ) {
    const run = () => super.hooks(name, payload, callback)
    if (TRACED_HOOKS.has(name)) return traced(name, payload, run)
    const failures =
      UNAWAITED_HOOKS.has(name) && this.#unawaitedFailures.get(name)
    if (!failures) return run()
    return run().then(
      (result: unknown) => {
        failures.recovered()
        return result
      },
      (error: unknown) => failures.failed(error),
    )
  }
}
