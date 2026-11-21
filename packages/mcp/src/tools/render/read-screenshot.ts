import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { DEFAULT_WATCHDOG_MS } from '#app-shell/shell-html.js'
import { CAPTURE_PENDING, CAPTURE_UNCLAIMED } from '#stores/capture-store.js'
import { errorResult, imageResult } from '#tools/result.js'

import type { CaptureAccess } from './capture-store.js'

import { CapturedImageSchema } from './target.js'

const WAIT_MS = 20_000

const seconds = (ms: number) => Math.round(ms / 1000)

const InputSchema = z.strictObject({
  captureId: z.string().describe('`capture.id` from screenshot_preview.'),
})

const OutputSchema = CapturedImageSchema.pick({
  width: true,
  height: true,
  cropped: true,
})

async function waitForCapture(
  { captures, captureOwner }: CaptureAccess,
  captureId: string,
  claimWaitMs: number,
) {
  const result = await captures.wait(captureOwner, captureId, WAIT_MS)
  return result === CAPTURE_UNCLAIMED
    ? captures.wait(captureOwner, captureId, claimWaitMs)
    : result
}

async function readScreenshot(
  access: CaptureAccess,
  captureId: string,
  claimWaitMs: number,
) {
  const result = await waitForCapture(access, captureId, claimWaitMs)
  if (result === null) {
    return errorResult(
      'Unknown or expired captureId; call screenshot_preview again.',
    )
  }
  if (result === CAPTURE_UNCLAIMED) {
    return errorResult(
      `No app view picked this capture up within ${seconds(WAIT_MS + claimWaitMs)} s, so this client does not appear to render MCP Apps views; terminal and API clients never do. Calling again will not help. Have a person check the editor preview instead: render_document answers with its link.`,
    )
  }
  if (result === CAPTURE_PENDING) {
    return errorResult(
      'The app view is still rendering; call again to keep waiting.',
    )
  }
  if ('error' in result) {
    return errorResult(`The app view could not capture: ${result.error}`)
  }
  return imageResult(result.image)
}

/** `claimWaitMs` is the shell's watchdog: past it, a view that will render has claimed the capture or reported why it cannot. */
export function registerReadScreenshotTool(
  server: ToolServer,
  access: CaptureAccess,
  claimWaitMs = DEFAULT_WATCHDOG_MS,
) {
  server.registerTool(
    'read_preview_screenshot',
    {
      title: 'Read preview screenshot',
      description: `Returns the image screenshot_preview captured, waiting up to ${seconds(WAIT_MS)} s for the app view to finish, and ${seconds(claimWaitMs)} s more where none has shown up yet. It says so when no view will ever capture, which ends the wait: do not poll past that.`,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (args) => readScreenshot(access, args.captureId, claimWaitMs),
  )
}
