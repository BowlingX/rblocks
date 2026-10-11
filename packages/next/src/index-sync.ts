import 'server-only'
import type { ContentIndexSpec } from '@rblocks/core/cms/index-spec'

import {
  executeGraphQL,
  isTransientRequestError,
  isUnauthenticatedError,
} from '@rblocks/core/cms'
import { SyncContentIndexSpecMutation } from '@rblocks/core/cms/index-spec'
import { canonicalJson } from '@rblocks/core/utils/canonical-json'

import type { App } from './define.js'

import { registeredApps } from './apps.js'
import { isProductionBuild } from './env.js'
import { schemaSyncTokenClient } from './server.js'

const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 60_000
const OWNER_KINDS = ['components', 'documents', 'collections'] as const

interface SyncState {
  pushed: string | null
  timer: ReturnType<typeof setTimeout> | null
}

const STATE_KEY = Symbol.for('@rblocks/next/index-sync')

function syncState() {
  const holder = globalThis as { [STATE_KEY]?: SyncState }
  holder[STATE_KEY] ??= { pushed: null, timer: null }
  return holder[STATE_KEY]
}

/**
 * Every app of a server shares one backend and pushes one merged spec, so two
 * apps must agree on each type they both define.
 */
export function assertIndexSpecFits(app: App) {
  const conflicts = registeredApps()
    .filter((other) => other.id !== app.id)
    .flatMap((other) =>
      OWNER_KINDS.flatMap((kind) =>
        Object.entries(app.indexSpec[kind]).flatMap(([name, owner]) => {
          const theirs = other.indexSpec[kind][name]
          return theirs && canonicalJson(theirs) !== canonicalJson(owner)
            ? [`${kind} "${name}" (app "${other.id}")`]
            : []
        }),
      ),
    )
  if (conflicts.length > 0) {
    throw new Error(
      `@rblocks/next: app "${app.id}" indexes types differently from another app on this server: ${conflicts.join(', ')}.`,
    )
  }
}

function mergedSpec(): ContentIndexSpec {
  const specs = registeredApps().map((app) => app.indexSpec)
  return {
    version: 1,
    components: Object.assign({}, ...specs.map((spec) => spec.components)),
    documents: Object.assign({}, ...specs.map((spec) => spec.documents)),
    collections: Object.assign({}, ...specs.map((spec) => spec.collections)),
  }
}

function schedule(app: App, delayMs: number, retryMs: number) {
  const state = syncState()
  if (state.timer) clearTimeout(state.timer)
  state.timer = setTimeout(() => void push(app, retryMs), delayMs)
  state.timer.unref?.()
}

async function sendSpec(app: App, spec: ContentIndexSpec) {
  const tokens = schemaSyncTokenClient()
  const send = async () =>
    executeGraphQL(
      SyncContentIndexSpecMutation,
      { spec },
      {
        endpoint: app.env.BLOCKS_GRAPHQL_URL,
        authToken: await tokens.getAccessToken(),
      },
    )
  try {
    await send()
  } catch (error) {
    if (!isUnauthenticatedError(error)) throw error
    tokens.invalidate()
    await send()
  }
}

async function push(app: App, retryMs: number) {
  const state = syncState()
  state.timer = null
  const spec = mergedSpec()
  const body = canonicalJson(spec)
  if (body === state.pushed) return
  try {
    await sendSpec(app, spec)
    state.pushed = body
  } catch (error) {
    if (isTransientRequestError(error)) {
      schedule(app, retryMs, Math.min(retryMs * 2, MAX_RETRY_MS))
      return
    }
    app.onDegraded('content index sync', [
      {
        resolver: 'schema:sync',
        fieldPath: '',
        message: `${error instanceof Error ? error.message : String(error)}. Search and collection indexes keep the last synced schema; grant the app's OAuth client the schema:sync scope.`,
      },
    ])
  }
}

/**
 * Pushes the index spec of every app in this server to the backend once the
 * current module evaluation settles, and again whenever a redefined app (dev
 * reloads) changes it. Off during builds, outside Node.js and with
 * `BLOCKS_SCHEMA_SYNC=off`.
 */
export function scheduleIndexSpecSync(app: App) {
  if (
    process.env['NEXT_RUNTIME'] !== 'nodejs' ||
    isProductionBuild() ||
    app.env.BLOCKS_SCHEMA_SYNC === 'off'
  ) {
    return
  }
  schedule(app, 0, FIRST_RETRY_MS)
}
