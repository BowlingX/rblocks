'use client'

import { useEffectEvent, useLayoutEffect, useRef } from 'react'

import type { RenderSurface } from '#cms/renderer/render-surface.js'

import { withViewTransition } from '#utils/view-transition.js'

import { applyColorScheme } from './color-scheme.js'
import { sizeFrameToContent } from './content-height.js'
import {
  keepFrameScrollable,
  setFrameDirection,
  syncFrameRoot,
} from './frame-root.js'
import { siteDirection } from './site-direction.js'

interface FrameRootOptions {
  surface: RenderSurface
  dark: boolean
  /** The ThemeProvider's color scheme preset, `default` for none. */
  colorScheme: string
  /** Animates color scheme changes in a view transition. */
  transition?: boolean
}

/**
 * Mirrors the parent's root classes onto the frame's (see `syncFrameRoot`),
 * then the color scheme as a `dark`/`light` class, `color-scheme` and
 * `data-color-scheme`, so frame content styles dark mode with plain `.dark`
 * selectors.
 */
export function useFrameRoot(
  mountNode: HTMLElement | null,
  { surface, dark, colorScheme, transition = false }: FrameRootOptions,
) {
  const schemedDocument = useRef<Document | null>(null)
  const applyScheme = useEffectEvent((root: HTMLElement) => {
    applyColorScheme(root, { dark, colorScheme })
  })

  useLayoutEffect(() => {
    const frameDocument = mountNode?.ownerDocument
    if (!frameDocument) return
    return syncFrameRoot(frameDocument, surface, () =>
      applyScheme(frameDocument.documentElement),
    )
  }, [mountNode, surface])

  useLayoutEffect(() => {
    const frameDocument = mountNode?.ownerDocument
    if (!frameDocument || schemedDocument.current !== frameDocument) {
      schemedDocument.current = frameDocument ?? null
      return
    }
    const apply = () => applyScheme(frameDocument.documentElement)
    if (transition) withViewTransition(frameDocument, apply)
    else apply()
  }, [mountNode, dark, colorScheme, transition])
}

/** A frame does not inherit the `dir` of its iframe; without one it takes the site's. */
export function useFrameDirection(
  mountNode: HTMLElement | null,
  dir?: string | undefined,
) {
  useLayoutEffect(() => {
    if (!mountNode) return
    const direction = dir ?? siteDirection()
    if (direction) setFrameDirection(mountNode.ownerDocument, direction)
  }, [mountNode, dir])
}

interface FrameSizing {
  /** Sizes the frame to its content (see `sizeFrameToContent`); frames without one keep their own sizing. */
  viewportHeight?: number | undefined
  /** Keeps a frame that scrolls itself scrollable (see `keepFrameScrollable`). */
  scrollable?: boolean
}

export function useFrameSizing(
  mountNode: HTMLElement | null,
  { viewportHeight, scrollable = false }: FrameSizing,
) {
  useLayoutEffect(() => {
    const frameDocument = mountNode?.ownerDocument
    if (!frameDocument) return
    if (viewportHeight !== undefined) {
      sizeFrameToContent(frameDocument, viewportHeight)
    }
    if (scrollable) keepFrameScrollable(frameDocument)
  }, [mountNode, viewportHeight, scrollable])
}
