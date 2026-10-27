import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { CAPTURE_PENDING } from '#stores/capture-store.js'
import { errorResult, imageResult } from '#tools/result.js'

import type { CaptureAccess } from './capture-store.js'

import { CapturedImageSchema } from './target.js'

const WAIT_MS = 20_000

const InputSchema = z.object({
  captureId: z.string().describe('`capture.id` from screenshot_preview.'),
})

const OutputSchema = CapturedImageSchema.pick({
  width: true,
  height: true,
  cropped: true,
})

async function readScreenshot(
  { captures, captureOwner }: CaptureAccess,
  captureId: string,
) {
  const result = await captures.wait(captureOwner, captureId, WAIT_MS)
  if (result === null) {
    return errorResult(
      'Unknown or expired captureId; call screenshot_preview again.',
    )
  }
  if (result === CAPTURE_PENDING) {
    return errorResult(
      'The app view has not captured yet; call again to keep waiting. Hosts that do not show MCP Apps never capture.',
    )
  }
  if ('error' in result) {
    return errorResult(`The app view could not capture: ${result.error}`)
  }
  return imageResult(result.image)
}

export function registerReadScreenshotTool(
  server: ToolServer,
  access: CaptureAccess,
) {
  server.registerTool(
    'read_preview_screenshot',
    {
      title: 'Read preview screenshot',
      description: `Returns the image screenshot_preview captured, waiting up to ${WAIT_MS / 1000} s for the app view to finish.`,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (args) => readScreenshot(access, args.captureId),
  )
}
