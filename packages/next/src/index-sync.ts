import 'server-only'
import type { ContentIndexSpec } from '@rblocks/core/cms/index-spec'

import {
  isForbiddenError,
  isTransientRequestError,
  retryAfterOf,
} from '@rblocks/core/cms'
import { SyncContentIndexSpecMutation } from '@rblocks/core/cms/index-spec'
import { failureMessage } from '@rblocks/core/cms/static'
import { contentRequest } from '@rblocks/core/content'
import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import { canonicalJson } from '@rblocks/core/utils/canonical-json'

import type { App } from './define.js'

import { registeredApps } from './apps.js'
import { isProductionBuild } from './production-build.js'
import { schemaSyncTokenClient } from './server.js'
import { siteRevision } from './site-revision.js'

const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 60_000
const OWNER_KINDS = ['components', 'documents', 'collections'] as const

interface SyncState {
  pushed: string | null
  timer?: ReturnType<typeof setTimeout>
  queue: Promise<void>
}

function syncState() {
  return processShared('index-sync', null, (): SyncState => ({
    pushed: null,
    queue: Promise.resolve(),
  }))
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
  const apps = registeredApps()
  const specs = apps.map((app) => app.indexSpec)
  return {
    version: 1,
    revision: siteRevision(apps),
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
      const waitMs = Math.max(retryMs, retryAfterOf(error) ?? 0)
      schedule(app, waitMs, Math.min(retryMs * 2, MAX_RETRY_MS))
      return
    }
    app.onDegraded('content index sync', [
      { resolver: 'schema:sync', fieldPath: '', message: syncFailure(error) },
    ])
  }
}

function syncFailure(error: unknown) {
  const remedy = isForbiddenError(error)
    ? "grant the app's OAuth client the schema:sync scope"
    : 'the next schema change syncs again'
  return `${failureMessage(error)}. Search and collection indexes keep the last synced schema; ${remedy}.`
}

const NEXT_WORKER_ENTRY =
  /next[/\\]dist[/\\](?:lib[/\\]worker|compiled[/\\]jest-worker)[/\\]/u

const inNextWorker = () => NEXT_WORKER_ENTRY.test(process.argv[1] ?? '')

/** Pushes the merged index spec to the backend after module evaluation and on changes; off during builds, in the workers `next dev` starts to validate routes and collect static params, outside Node.js and with `BLOCKS_SCHEMA_SYNC=off`. */
export function scheduleIndexSpecSync(app: App) {
  if (
    process.env['NEXT_RUNTIME'] !== 'nodejs' ||
    isProductionBuild() ||
    inNextWorker() ||
    app.env.BLOCKS_SCHEMA_SYNC === 'off'
  ) {
    return
  }
  schedule(app, 0, FIRST_RETRY_MS)
}
