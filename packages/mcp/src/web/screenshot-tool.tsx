'use client'

import { useWebMCP } from '@mcp-b/react-webmcp'
import { useEditorStoreApi } from '@rblocks/core/editor'
import { useEditorFrameList } from '@rblocks/core/internal/editor/editor-frames-context.jsx'
import * as z from 'zod'

import { ViewportSchema } from '#tools/render/target.js'
import { imageResult } from '#tools/result.js'
import { ToolError } from '#tools/tool-error.js'

import { frameBody, nodeClip, viewportIframe } from './frame-capture.js'
import { guarded, invalidArguments, READ_ONLY } from './tool-call.js'

const DESCRIPTION = [
  'Screenshot the document open in the editor as its canvas shows it, to check',
  'how it looks. `scope: "selection"` or a `nodeId` from get_open_document',
  'crops to that node where it sits on the page. Editor placeholders such as',
  'empty slots are visible.',
].join(' ')

const ScreenshotInput = z.object({
  scope: z
    .enum(['document', 'selection'])
    .optional()
    .describe('Defaults to the whole document.'),
  nodeId: z
    .string()
    .optional()
    .describe('Node to capture; takes precedence over the selection.'),
  viewport: ViewportSchema.extract(['desktop', 'mobile'])
    .optional()
    .describe('Canvas frame to capture; desktop by default.'),
})

type ScreenshotInput = z.infer<typeof ScreenshotInput>

/** Null captures the whole document. */
function nodeToCapture(
  { scope, nodeId }: ScreenshotInput,
  selectedNodeId: string | null,
) {
  if (nodeId) return nodeId
  if (scope !== 'selection') return null
  if (!selectedNodeId) {
    throw new ToolError(
      'No node is selected; pass a `nodeId` or ask the user to select one.',
    )
  }
  return selectedNodeId
}

export function ScreenshotTool() {
  const storeApi = useEditorStoreApi()
  const frames = useEditorFrameList()
  useWebMCP({
    name: 'screenshot_open_document',
    description: DESCRIPTION,
    inputSchema: ScreenshotInput,
    annotations: { title: 'Screenshot open document', ...READ_ONLY },
    execute: guarded('screenshot_open_document', async (input) => {
      const parsed = ScreenshotInput.safeParse(input)
      if (!parsed.success) return invalidArguments(parsed.error)
      const { selectedNodeId, iframes } = storeApi.getState()
      const nodeId = nodeToCapture(parsed.data, selectedNodeId)
      const viewport = parsed.data.viewport ?? 'desktop'
      const body = frameBody(
        viewportIframe(frames, iframes, viewport),
        viewport,
      )
      const clip = nodeId ? nodeClip(body, nodeId) : undefined
      const { captureNode } = await import('#app/capture/capture-dom.js')
      return imageResult(await captureNode(body, clip))
    }),
  })
  return null
}
