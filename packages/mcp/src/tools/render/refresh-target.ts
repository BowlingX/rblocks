import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { lookupDocumentRow } from '#tools/resolve-row.js'
import { jsonResult } from '#tools/result.js'

import type { RenderOrigin } from './target.js'

import { readDocumentSnapshot } from './document-snapshot.js'
import {
  type RenderDocumentDeps,
  buildRenderTarget,
} from './document-target.js'
import { RefreshRenderSchema, RenderOriginSchema } from './target.js'
import { registerAppOnlyTool } from './ui-meta.js'

const InputSchema = z.strictObject({ origin: RenderOriginSchema })

const GONE = 'That row no longer exists; the preview keeps its current target.'

async function refreshTarget(deps: RenderDocumentDeps, origin: RenderOrigin) {
  const { row } = await lookupDocumentRow(deps.gql, origin.rowId, origin.tree)
  if (!row) return jsonResult({ render: null }, GONE)
  const target = buildRenderTarget(deps, origin, row)
  const snapshot = await readDocumentSnapshot(deps.gql, target.snapshot)
  return jsonResult(
    { render: { target, ...snapshot } },
    `Refreshed "${target.name}" for the preview app.`,
  )
}

export function registerRefreshTargetTool(
  server: ToolServer,
  deps: RenderDocumentDeps,
) {
  registerAppOnlyTool(
    server,
    'refresh_render_target',
    {
      title: 'Refresh render target',
      description:
        'Used by the preview app on refresh: re-resolves the row a render_document answer came from and returns the current target with its document.',
      inputSchema: InputSchema,
      outputSchema: RefreshRenderSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (args) => refreshTarget(deps, args.origin),
  )
}
