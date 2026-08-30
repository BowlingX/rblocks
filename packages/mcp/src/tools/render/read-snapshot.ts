import { z } from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'
import { StaticDocumentSchema } from '#tools/static-content.js'

import { type SnapshotDeps, componentSnapshot } from './component-snapshot.js'
import { readDocumentSnapshot } from './document-snapshot.js'
import {
  type SnapshotArgs,
  type SnapshotResult,
  SnapshotArgsSchema,
} from './target.js'
import { registerAppOnlyTool } from './ui-meta.js'

const InputSchema = z.object({ target: SnapshotArgsSchema })

const OutputSchema = z.object({
  document: StaticDocumentSchema,
  deleted: z
    .boolean()
    .describe(
      'The document is no longer in any tree; the preview shows retained content.',
    ),
})

async function readSnapshot(
  ctx: SnapshotDeps,
  target: SnapshotArgs,
): Promise<SnapshotResult> {
  return target.kind === 'component'
    ? { document: await componentSnapshot(ctx, target), deleted: false }
    : readDocumentSnapshot(ctx.gql, target)
}

/** The preview app fetches the document JSON this way, so the model never carries it. */
export function registerReadSnapshotTool(
  server: ToolServer,
  ctx: SnapshotDeps,
) {
  registerAppOnlyTool(
    server,
    'read_render_snapshot',
    {
      title: 'Read render snapshot',
      description:
        'Used by the preview app: returns the document JSON for the `snapshot` a render_document or preview_component answer carries. Large; not for reading.',
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) =>
      jsonResult(
        await readSnapshot(ctx, args.target),
        'Snapshot delivered to the preview app.',
      ),
  )
}
