'use client'

import { type ReactNode, useEffect, useState } from 'react'

import type { SchemaRegistry } from '#cms/document/types.js'

import {
  type PrepareStaticRenderOptions,
  prepareStaticRender,
} from './client-render.js'

export interface ClientStaticRendererProps<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> extends PrepareStaticRenderOptions<TRegistry> {
  /** Reports readiness so hosts can gate reveal animations. */
  onReadyChange?: (ready: boolean) => void
  /** Reports a thrown prepare, so hosts can swap in their own error state. */
  onErrorChange?: (failed: boolean) => void
}

type RenderState =
  | { status: 'loading' }
  | { status: 'ready'; node: ReactNode }
  | { status: 'error' }

function useStaticRenderResult<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolve,
  resolveDocumentHref,
}: PrepareStaticRenderOptions<TRegistry>): RenderState {
  const [state, setState] = useState<RenderState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    // Keeps the previous tree visible while a refreshed snapshot prepares.
    setState((previous) =>
      previous.status === 'ready' ? previous : { status: 'loading' },
    )
    const run = async () => {
      try {
        const { node } = await prepareStaticRender({
          document,
          registry,
          resolve,
          resolveDocumentHref,
        })
        if (!cancelled) setState({ status: 'ready', node })
      } catch (error) {
        console.error('[blocks] static preview render failed:', error)
        if (!cancelled) setState({ status: 'error' })
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [document, registry, resolve, resolveDocumentHref])

  return state
}

/**
 * Renders a static document snapshot in the browser without tiptap or Yjs.
 * All external data is preloaded before the tree mounts; until then (and on
 * a thrown prepare) nothing renders — hosts react via the callbacks.
 */
export function ClientStaticRenderer<TRegistry extends SchemaRegistry>({
  onReadyChange,
  onErrorChange,
  ...options
}: ClientStaticRendererProps<TRegistry>) {
  const state = useStaticRenderResult(options)

  useEffect(() => {
    onReadyChange?.(state.status === 'ready')
  }, [onReadyChange, state.status])

  useEffect(() => {
    onErrorChange?.(state.status === 'error')
  }, [onErrorChange, state.status])

  return state.status === 'ready' ? state.node : null
}
