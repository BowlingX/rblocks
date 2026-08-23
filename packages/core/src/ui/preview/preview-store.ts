import { createStore, type StoreApi } from 'zustand'

import {
  VIEWPORT_PRESETS,
  VIEWPORT_WIDTHS,
  type ViewportPresetId,
  presetForWidth,
} from '#ui/viewport-presets'

export const MIN_FRAME_SIZE = 240
export const MAX_FRAME_WIDTH = 3840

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

function adjacentPresetId(width: number, step: 1 | -1): ViewportPresetId {
  const count = VIEWPORT_PRESETS.length
  const exact = VIEWPORT_PRESETS.findIndex((preset) => preset.width === width)
  if (exact >= 0) return VIEWPORT_PRESETS[(exact + step + count) % count]!.id

  let nearest = 0
  for (let i = 1; i < count; i += 1) {
    const distance = Math.abs(VIEWPORT_PRESETS[i]!.width - width)
    if (distance < Math.abs(VIEWPORT_PRESETS[nearest]!.width - width)) {
      nearest = i
    }
  }
  return VIEWPORT_PRESETS[nearest]!.id
}

export function selectActivePreset(state: PreviewStore) {
  return presetForWidth(state.width)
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
      get().selectDevice(adjacentPresetId(get().width, 1))
    },

    previousDevice: () => {
      get().selectDevice(adjacentPresetId(get().width, -1))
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
