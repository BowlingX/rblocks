import { type RenderTarget, RenderTargetSchema } from '#tools/render/target.js'

import type { ToolResultParams } from './host-types.js'

export function renderTargetOf(value: unknown): RenderTarget | null {
  const parsed = RenderTargetSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export function targetOfToolResult(result: ToolResultParams | null) {
  return renderTargetOf(result?.structuredContent)
}

export function routeForTarget(target: RenderTarget) {
  return `/${target.kind}`
}

/** The tool's own explanation of a failed call, as the host relays it. */
export function textOfToolResult(result: ToolResultParams | null) {
  const blocks = Array.isArray(result?.content)
    ? (result.content as { type?: string; text?: string }[])
    : []
  return blocks.find((block) => block.type === 'text')?.text ?? null
}
