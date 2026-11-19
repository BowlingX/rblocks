import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { errorResult, jsonResult } from '#tools/result.js'

import type { CaptureAccess } from './capture-store.js'

import { MAX_CAPTURE_ERROR } from './image-limit.js'
import { CapturedImageSchema } from './target.js'
import { registerAppOnlyTool } from './ui-meta.js'

const InputSchema = z.strictObject({
  captureId: z.string(),
  image: CapturedImageSchema.optional(),
  error: z.string().max(MAX_CAPTURE_ERROR).optional(),
})

type SubmitInput = z.infer<typeof InputSchema>

const answer = (captureId: string, held: boolean, text: string) =>
  held
    ? jsonResult({ captureId }, text)
    : errorResult('Unknown or expired captureId.')

async function submit(
  { captures, captureOwner }: CaptureAccess,
  { captureId, image, error }: SubmitInput,
) {
  const result = image ? { image } : { error: error ?? 'No image was sent.' }
  const held = await captures.fulfil(captureOwner, captureId, result)
  return answer(captureId, held, 'Screenshot delivered.')
}

const ClaimInputSchema = InputSchema.pick({ captureId: true })

async function claim(
  { captures, captureOwner }: CaptureAccess,
  captureId: string,
) {
  const held = await captures.claim(captureOwner, captureId)
  return answer(captureId, held, 'Capture claimed.')
}

export function registerClaimScreenshotTool(
  server: ToolServer,
  access: CaptureAccess,
) {
  registerAppOnlyTool(
    server,
    'claim_preview_screenshot',
    {
      title: 'Claim preview screenshot',
      description:
        'Used by the preview app to report that a view picked up the capture screenshot_preview asked for. Not for the model.',
      inputSchema: ClaimInputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (args) => claim(access, args.captureId),
  )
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
