import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'

import type { CaptureAccess } from './capture-store.js'
import type { SnapshotDeps } from './component-snapshot.js'
import type { RenderDocumentDeps } from './document-target.js'

import {
  PreviewComponentInputSchema,
  componentTarget,
} from './preview-component.js'
import { RenderDocumentInputSchema, documentTarget } from './render-document.js'
import { ViewportSchema } from './target.js'
import { uiToolMeta } from './ui-meta.js'

const DESCRIPTION = [
  'Check how a page, symbol, template or component looks: the app view renders',
  'it and captures an image. Pass `document` as for render_document or',
  '`component` as for preview_component, then call read_preview_screenshot with',
  'the returned `capture.id`. Only a host that renders MCP Apps views with',
  'their embedded frame can capture: a terminal or API client never does, and',
  'Claude currently blocks that frame.',
].join(' ')

const InputSchema = z.strictObject({
  document: RenderDocumentInputSchema.optional(),
  component: PreviewComponentInputSchema.optional(),
  viewport: ViewportSchema.optional().describe(
    'Width the page lays out at; desktop by default.',
  ),
})

type ScreenshotPreviewInput = z.infer<typeof InputSchema>

interface ScreenshotDeps
  extends SnapshotDeps, RenderDocumentDeps, CaptureAccess {}

function targetOf(deps: ScreenshotDeps, args: ScreenshotPreviewInput) {
  if (args.document && !args.component) {
    return documentTarget(deps, args.document)
  }
  if (args.component && !args.document) {
    return componentTarget(deps, args.component)
  }
  throw new ToolError('Pass exactly one of `document` or `component`.')
}

async function screenshotPreview(
  deps: ScreenshotDeps,
  args: ScreenshotPreviewInput,
) {
  const target = await targetOf(deps, args)
  const capture = {
    id: await deps.captures.open(deps.captureOwner),
    viewport: args.viewport ?? 'desktop',
  }
  return jsonResult(
    { ...target, capture },
    `Capturing "${target.name}" in the app view; call read_preview_screenshot with captureId "${capture.id}".`,
  )
}

export function registerScreenshotPreviewTool(
  server: ToolServer,
  deps: ScreenshotDeps,
) {
  server.registerTool(
    'screenshot_preview',
    {
      title: 'Screenshot preview',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: uiToolMeta(['model', 'app']),
    },
    (args) => screenshotPreview(deps, args),
  )
}
