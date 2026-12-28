'use client'

import { useWebMCP } from '@mcp-b/react-webmcp'
import { useEditorStoreApi } from '@rblocks/core/editor'
import { useEditorFrameList } from '@rblocks/core/internal/editor/editor-frames-context.jsx'
import * as z from 'zod'

import { ViewportSchema } from '#tools/render/target.js'
import { imageResult, ToolError } from '#tools/result.js'

import { canvasFrame, frameBody, nodeClip } from './frame-capture.js'
import { guarded, READ_ONLY } from './tool-call.js'

const DESCRIPTION = [
  'Screenshot the document open in the editor as its canvas shows it, to check',
  'how it looks. `scope: "selection"` or a `nodeId` from get_open_document',
  'crops to that node where it sits on the page. Editor placeholders such as',
  'empty slots are visible.',
].join(' ')

const ScreenshotInput = z.strictObject({
  scope: z
    .enum(['document', 'selection'])
    .optional()
    .describe('Defaults to the whole document.'),
  nodeId: z
    .string()
    .optional()
    .describe('Node to capture; takes precedence over the selection.'),
  viewport: ViewportSchema.optional().describe(
    'Canvas frame to capture, by the viewport its width stands for; the first frame by default. People choose which frames the canvas shows.',
  ),
  width: z
    .number()
    .int()
    .optional()
    .describe('Width of the frame, where two frames share a viewport.'),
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
      const { selectedNodeId, iframes } = storeApi.getState()
      const nodeId = nodeToCapture(input, selectedNodeId)
      const frame = canvasFrame(frames, input)
      const body = frameBody(
        iframes.get(frame.id)?.iframeRef.current,
        frame.viewport,
      )
      const clip = nodeId ? nodeClip(body, nodeId) : undefined
      const { captureNode } = await import('#app/capture/capture-dom.js')
      return imageResult(await captureNode(body, clip))
    }),
  })
  return null
}
