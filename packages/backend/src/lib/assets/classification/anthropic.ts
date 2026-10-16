import Anthropic, { APIError } from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import * as z from 'zod'

import type { AssetClassifier, ClassificationResult } from './types.js'

const ResultSchema = z.object({
  alt: z
    .string()
    .describe(
      'Concise alternative text describing the image for screen readers, one sentence, no "image of" prefix.',
    ),
  tags: z
    .array(z.string())
    .describe(
      'Three to eight lowercase keyword tags describing subjects, style and mood.',
    ),
})

const PROMPT =
  'Describe this image for a content management system. Return alt text and search tags.'

export class AnthropicClassifier implements AssetClassifier {
  readonly provider = 'anthropic'

  private readonly client: Anthropic

  constructor(
    apiKey: string,
    readonly model: string,
  ) {
    // The classify job retries on its own; SDK retries would multiply paid calls.
    this.client = new Anthropic({ apiKey, timeout: 60000, maxRetries: 0 })
  }

  async classifyImage(image: {
    data: Uint8Array
    mediaType: 'image/jpeg'
  }): Promise<ClassificationResult> {
    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: image.mediaType,
                data: Buffer.from(image.data).toString('base64'),
              },
            },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
      output_config: { format: zodOutputFormat(ResultSchema) },
    })
    if (!response.parsed_output) {
      throw new Error(
        `Classification produced no structured output (stop_reason: ${response.stop_reason})`,
      )
    }
    return response.parsed_output
  }
}

const TRANSIENT_CLIENT_STATUSES = new Set([408, 409, 429])

export function isPermanentClassificationError(error: unknown): boolean {
  if (error instanceof APIError) {
    const status = error.status ?? 0
    return (
      status >= 400 && status < 500 && !TRANSIENT_CLIENT_STATUSES.has(status)
    )
  }
  return false
}
