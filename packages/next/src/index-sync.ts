import 'server-only'
import type { ContentIndexSpec } from '@rblocks/core/cms/index-spec'

import { isTransientRequestError } from '@rblocks/core/cms'
import { SyncContentIndexSpecMutation } from '@rblocks/core/cms/index-spec'
import { contentRequest } from '@rblocks/core/content'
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
  timer?: ReturnType<typeof setTimeout>
  queue: Promise<void>
}

const STATE_KEY = Symbol.for('@rblocks/next/index-sync')

function syncState() {
  const holder = globalThis as { [STATE_KEY]?: SyncState }
  holder[STATE_KEY] ??= { pushed: null, queue: Promise.resolve() }
  return holder[STATE_KEY]
}

/** Throws when another app on this server indexes a shared type differently. */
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
  const run = () => push(app, retryMs)
  clearTimeout(state.timer)
  state.timer = setTimeout(() => {
    state.queue = state.queue.then(run, run)
  }, delayMs)
  state.timer.unref?.()
}

async function sendSpec(app: App, spec: ContentIndexSpec) {
  await contentRequest(
    { endpoint: app.env.BLOCKS_GRAPHQL_URL, tokens: schemaSyncTokenClient() },
    SyncContentIndexSpecMutation,
    { spec },
  )
}

async function push(app: App, retryMs: number) {
  const state = syncState()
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

/** Pushes the merged index spec to the backend after module evaluation and on changes; off during builds, outside Node.js and with `BLOCKS_SCHEMA_SYNC=off`. */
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
