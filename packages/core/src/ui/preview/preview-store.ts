import { createStore, type StoreApi } from 'zustand'

import {
  VIEWPORT_PRESETS,
  type ViewportPreset,
  presetForWidth,
} from '#ui/viewport-presets'
import {
  MAX_VIEWPORT_WIDTH,
  MIN_VIEWPORT_WIDTH,
  VIEWPORT_WIDTHS,
  type ViewportPresetId,
} from '#viewport'

export const MIN_FRAME_SIZE = MIN_VIEWPORT_WIDTH
export const MAX_FRAME_WIDTH = MAX_VIEWPORT_WIDTH

export interface PreviewSize {
  width: number
  height: number
}

/** Frame viewport in CSS pixels, clamped to the available area. */
export interface FrameGeometry {
  width: number
  height: number | null
  maxWidth: number | null
  maxHeight: number | null
}

interface PreviewState {
  width: number
  /** Height set by the user; null tracks the available height. */
  heightOverride: number | null
  fullscreen: boolean
  frameKey: number
  availableSize: PreviewSize | null
}

interface PreviewActions {
  setWidth: (width: number) => void
  setHeight: (height: number) => void
  selectDevice: (id: ViewportPresetId) => void
  nextDevice: () => void
  previousDevice: () => void
  setFullscreen: (fullscreen: boolean) => void
  reload: () => void
  setAvailableSize: (size: PreviewSize) => void
  /** Back to auto height, tracking the available area. */
  resetHeight: () => void
  /** Fresh session baseline: preset width, auto height, no fullscreen. */
  resetViewport: (id: ViewportPresetId) => void
}

export type PreviewStore = PreviewState & PreviewActions

export type PreviewStoreApi = StoreApi<PreviewStore>

export interface CreatePreviewStoreOptions {
  initialDevice?: ViewportPresetId
  initialWidth?: number
  initialHeight?: number
}

function clampWidth(width: number) {
  return Math.min(Math.max(Math.round(width), MIN_FRAME_SIZE), MAX_FRAME_WIDTH)
}

export function presetFits(preset: ViewportPreset, maxWidth: number | null) {
  return maxWidth == null || preset.width <= maxWidth
}

function adjacentPreset(state: PreviewStore, step: 1 | -1) {
  const { width, maxWidth } = selectFrameGeometry(state)
  const presets = VIEWPORT_PRESETS.filter((preset) =>
    presetFits(preset, maxWidth),
  )
  const exact = presets.findIndex((preset) => preset.width === width)
  if (exact >= 0) return presets.at((exact + step) % presets.length)
  return presets.toSorted(
    (a, b) => Math.abs(a.width - width) - Math.abs(b.width - width),
  )[0]
}

function stepDevice(state: PreviewStore, step: 1 | -1) {
  const preset = adjacentPreset(state, step)
  if (preset) state.selectDevice(preset.id)
}

export function selectActivePreset(state: PreviewStore) {
  return presetForWidth(selectFrameGeometry(state).width)
}

export function selectFrameGeometry(state: PreviewStore): FrameGeometry {
  const { width, heightOverride, availableSize, fullscreen } = state
  if (!availableSize) {
    return { width, height: heightOverride, maxWidth: null, maxHeight: null }
  }
  if (fullscreen) {
    return {
      width: availableSize.width,
      height: availableSize.height,
      maxWidth: null,
      maxHeight: null,
    }
  }
  const maxHeight = availableSize.height
  return {
    width: Math.min(width, availableSize.width),
    height: Math.min(heightOverride ?? maxHeight, maxHeight),
    maxWidth: availableSize.width,
    maxHeight,
  }
}

export function createPreviewStore({
  initialDevice = 'desktop',
  initialWidth,
  initialHeight,
}: CreatePreviewStoreOptions = {}) {
  return createStore<PreviewStore>((set, get) => ({
    width: clampWidth(initialWidth ?? VIEWPORT_WIDTHS[initialDevice]),
    heightOverride: initialHeight ?? null,
    fullscreen: false,
    frameKey: 0,
    availableSize: null,

    setWidth: (width) => {
      set({ width: clampWidth(width) })
    },

    setHeight: (height) => {
      const { maxHeight } = selectFrameGeometry(get())
      if (maxHeight != null && height >= maxHeight) {
        set({ heightOverride: null })
      } else {
        set({
          heightOverride: Math.max(Math.round(height), MIN_FRAME_SIZE),
        })
      }
    },

    selectDevice: (id) => {
      set({ width: VIEWPORT_WIDTHS[id] })
    },

    nextDevice: () => {
      stepDevice(get(), 1)
    },

    previousDevice: () => {
      stepDevice(get(), -1)
    },

    setFullscreen: (fullscreen) => {
      set({ fullscreen })
    },

    reload: () => {
      set({ frameKey: get().frameKey + 1 })
    },

    setAvailableSize: (size) => {
      set({ availableSize: size })
    },

    resetHeight: () => {
      set({ heightOverride: null })
    },

    resetViewport: (id) => {
      set({
        width: VIEWPORT_WIDTHS[id],
        heightOverride: null,
        fullscreen: false,
      })
    },
  }))
}
