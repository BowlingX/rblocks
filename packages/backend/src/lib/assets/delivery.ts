import { isStorageConfigured } from '../storage/index.js'

const DOWNLOADABLE_STATES = new Set(['uploaded', 'processing', 'ready'])

export function isReadyImage(state: string, category: string): boolean {
  return state === 'ready' && category === 'image'
}

export function toDownloadUrl(
  origin: string | null | undefined,
  id: string,
  state: string,
): string | null {
  return origin && isStorageConfigured() && DOWNLOADABLE_STATES.has(state)
    ? `${origin}/api/assets/${id}/download`
    : null
}
