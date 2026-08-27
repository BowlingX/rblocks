import { z } from 'zod'

import type { EditContext } from '#tools/edit-core.js'
import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'
import { StaticNodeSchema } from '#tools/static-content.js'

import { buildComponentSnapshot } from './component-snapshot.js'
import { readDocumentSnapshot } from './document-snapshot.js'
import { type SnapshotArgs, SnapshotArgsSchema } from './target.js'
import { uiToolMeta } from './ui-meta.js'

const InputSchema = z.object({ target: SnapshotArgsSchema })

const OutputSchema = z.object({
  document: z.object({ root: z.array(StaticNodeSchema) }),
})

function readSnapshot(ctx: EditContext, target: SnapshotArgs) {
  return target.kind === 'component'
    ? buildComponentSnapshot(ctx, target)
    : readDocumentSnapshot(ctx.gql, target)
}

/** App-only: the preview app fetches the document JSON this way, so the model never carries it. */
export function registerReadSnapshotTool(server: ToolServer, ctx: EditContext) {
  server.registerTool(
    'read_render_snapshot',
    {
      title: 'Read render snapshot',
      description:
        'Used by the preview app: returns the document JSON for the `snapshot` a render_document or preview_component answer carries. Large; not for reading.',
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: uiToolMeta(['app']),
    },
    async (args) =>
      jsonResult(
        { document: await readSnapshot(ctx, args.target) },
        'Snapshot delivered to the preview app.',
      ),
  )
}
