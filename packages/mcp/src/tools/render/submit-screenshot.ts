import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { errorResult, jsonResult } from '#tools/result.js'

import type { CaptureAccess } from './capture-store.js'

import { CapturedImageSchema } from './target.js'
import { registerAppOnlyTool } from './ui-meta.js'

const InputSchema = z.object({
  captureId: z.string(),
  image: CapturedImageSchema.optional(),
  error: z.string().max(500).optional(),
})

type SubmitInput = z.infer<typeof InputSchema>

async function submit(
  { captures, captureOwner }: CaptureAccess,
  { captureId, image, error }: SubmitInput,
) {
  const result = image ? { image } : { error: error ?? 'No image was sent.' }
  return (await captures.fulfil(captureOwner, captureId, result))
    ? jsonResult({ captureId }, 'Screenshot delivered.')
    : errorResult('Unknown or expired captureId.')
}

export function registerSubmitScreenshotTool(
  server: ToolServer,
  access: CaptureAccess,
) {
  registerAppOnlyTool(
    server,
    'submit_preview_screenshot',
    {
      title: 'Submit preview screenshot',
      description:
        'Used by the preview app to hand over the image screenshot_preview asked for. Not for the model.',
      inputSchema: InputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (args) => submit(access, args),
  )
}
