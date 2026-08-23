import { isUuid } from '#utils/uuid'

export const PREVIEW_SEGMENT = 'preview'

export interface WorkspaceSplat {
  /** Nested symbol document ids, in drill-down order. */
  stack: string[]
  preview: boolean
}

/**
 * Parses the `*` splat of the workspace routes: a stack of symbol document
 * ids, optionally ending in the `preview` segment.
 */
export function parseWorkspaceSplat(splat: string | undefined): WorkspaceSplat {
  const segments = splat
    ? splat
        .split('/')
        .map((segment) => segment.trim())
        .filter(Boolean)
    : []
  return {
    stack: segments.filter((segment) => isUuid(segment)),
    preview: segments.at(-1) === PREVIEW_SEGMENT,
  }
}
