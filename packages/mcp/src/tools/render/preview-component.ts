import { z } from 'zod'

import type { EditContext } from '#tools/edit-core.js'
import type { ToolServer } from '#tools/guard.js'

import { SeedDefaultSlotsSchema } from '#edit/seed-default-slots.js'
import { jsonResult } from '#tools/result.js'

import { type SnapshotDeps, componentSnapshot } from './component-snapshot.js'
import {
  type ComponentSnapshotArgs,
  type RenderTarget,
  RenderTargetSchema,
} from './target.js'
import { uiToolMeta } from './ui-meta.js'

const DESCRIPTION = [
  'Show one component as it renders, seeded from `defaultProps` and',
  '`defaultSlots` with `props` overriding whole values like add_component, in',
  'hosts that support MCP Apps. Asset and link props take an id; symbol',
  'references are not supported here. Nothing is stored.',
].join(' ')

const InputSchema = z.object({
  type: z.string().min(1).describe('Component type from list_components.'),
  props: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Prop names to whole values, merged over `defaultProps`.'),
  seedDefaultSlots: SeedDefaultSlotsSchema.optional(),
})

type PreviewComponentInput = z.infer<typeof InputSchema>

function snapshotOf(args: PreviewComponentInput): ComponentSnapshotArgs {
  return {
    kind: 'component',
    type: args.type,
    props: args.props ?? {},
    seedDefaultSlots: args.seedDefaultSlots,
  }
}

function labelOf(ctx: EditContext, type: string) {
  return ctx.components.find((c) => c.type === type)?.displayLabel ?? type
}

/** Builds the snapshot here so invalid input fails for the model, not silently in the app. */
async function previewComponent(
  ctx: SnapshotDeps,
  args: PreviewComponentInput,
) {
  const snapshot = snapshotOf(args)
  await componentSnapshot(ctx, snapshot)
  const target: RenderTarget = {
    kind: 'component',
    name: labelOf(ctx, args.type),
    snapshot,
  }
  return jsonResult(
    target,
    `Preview of component "${target.name}" is shown in the app view; without one, use describe_component and the editor.`,
  )
}

export function registerPreviewComponentTool(
  server: ToolServer,
  ctx: SnapshotDeps,
) {
  server.registerTool(
    'preview_component',
    {
      title: 'Preview component',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: RenderTargetSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: uiToolMeta(['model', 'app']),
    },
    (args) => previewComponent(ctx, args),
  )
}
