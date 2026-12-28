import { useSyncExternalStore } from 'react'

import * as z from 'zod'

import {
  readLocalStorage,
  storeLocally,
  subscribeToLocalStorage,
} from '#utils/local-storage.js'
import {
  DEFAULT_FRAMES,
  type FrameSize,
  MAX_FRAMES,
  MAX_VIEWPORT_WIDTH,
  MIN_VIEWPORT_WIDTH,
  type ViewportPresetId,
  withFrame,
  withFrameWidth,
  withoutFrame,
} from '#viewport'

const FRAMES_KEY = 'rblocks.canvas-frames'

const storedFramesSchema = z
  .array(
    z.object({
      id: z.string().min(1),
      width: z.number().int().min(MIN_VIEWPORT_WIDTH).max(MAX_VIEWPORT_WIDTH),
    }),
  )
  .min(1)
  .max(MAX_FRAMES)
  .refine((sizes) => new Set(sizes.map(({ id }) => id)).size === sizes.length)

function parseFrames(stored: string | null): readonly FrameSize[] {
  if (!stored) return DEFAULT_FRAMES
  try {
    return storedFramesSchema.parse(JSON.parse(stored))
  } catch {
    return DEFAULT_FRAMES
  }
}

let latest: { stored: string | null; frames: readonly FrameSize[] } = {
  stored: null,
  frames: DEFAULT_FRAMES,
}

/** This browser's canvas frames for the site; the default ones where none or no valid ones are stored. */
function readStoredFrames() {
  const stored = readLocalStorage(FRAMES_KEY)
  if (stored !== latest.stored) latest = { stored, frames: parseFrames(stored) }
  return latest.frames
}

/** Changes this browser's canvas frames in every open editor of the site. */
function storeFrames(frames: readonly FrameSize[]) {
  storeLocally(FRAMES_KEY, JSON.stringify(frames))
}

/** Adds a frame of the viewport and returns its id; null on a full canvas. */
export function addFrame(viewport: ViewportPresetId) {
  const before = readStoredFrames()
  const frames = withFrame(before, viewport)
  storeFrames(frames)
  return (
    frames.find(({ id }) => before.every((frame) => frame.id !== id))?.id ??
    null
  )
}

export function resizeFrame(id: string, width: number) {
  storeFrames(withFrameWidth(readStoredFrames(), id, width))
}

export function removeFrame(id: string) {
  storeFrames(withoutFrame(readStoredFrames(), id))
}

export function resetFrames() {
  storeFrames(DEFAULT_FRAMES)
}

const readDefaultFrames = () => DEFAULT_FRAMES

export function useStoredFrames() {
  return useSyncExternalStore(
    subscribeToLocalStorage,
    readStoredFrames,
    readDefaultFrames,
  )
}
