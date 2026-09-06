'use client'

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'

import type { SchemaRegistry } from '#cms/document/types.js'

import {
  type PrepareStaticRenderOptions,
  prepareStaticRender,
} from './client-render.js'

export interface ClientStaticRendererProps<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> extends PrepareStaticRenderOptions<TRegistry> {
  /** Reports readiness so hosts can gate reveal animations; reports false on unmount. */
  onReadyChange?: (ready: boolean) => void
  /** Reports a thrown prepare, so hosts can swap in their own error state. */
  onErrorChange?: (failed: boolean) => void
}

type RenderState =
  | { status: 'loading' }
  | { status: 'ready'; node: ReactNode }
  | { status: 'error' }

function prepare<TRegistry extends SchemaRegistry>(
  options: PrepareStaticRenderOptions<TRegistry>,
): Promise<RenderState> {
  return prepareStaticRender(options).then(
    ({ node }): RenderState => ({ status: 'ready', node }),
    (error: unknown): RenderState => {
      console.error('[rblocks] static preview render failed:', error)
      return { status: 'error' }
    },
  )
}

function useStaticRenderResult<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolve,
  resolveDocumentHref,
}: PrepareStaticRenderOptions<TRegistry>): RenderState {
  const [state, setState] = useState<RenderState>({ status: 'loading' })
  const options = useMemo(
    () => ({ document, registry, resolve, resolveDocumentHref }),
    [document, registry, resolve, resolveDocumentHref],
  )
  const taskRef = useRef<{
    options: typeof options
    result: Promise<RenderState>
  }>(null)

  useEffect(() => {
    let cancelled = false
    // Keeps the previous tree visible while a refreshed snapshot prepares.
    setState((previous) =>
      previous.status === 'ready' ? previous : { status: 'loading' },
    )
    const task =
      taskRef.current?.options === options
        ? taskRef.current
        : { options, result: prepare(options) }
    taskRef.current = task
    const run = async () => {
      const resolved = await task.result
      if (!cancelled) setState(resolved)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [options])

  return state
}

export function ClientStaticRenderer<TRegistry extends SchemaRegistry>({
  onReadyChange,
  onErrorChange,
  ...options
}: ClientStaticRendererProps<TRegistry>) {
  const state = useStaticRenderResult(options)

  useEffect(() => {
    onReadyChange?.(state.status === 'ready')
    return () => onReadyChange?.(false)
  }, [onReadyChange, state.status])

  useEffect(() => {
    onErrorChange?.(state.status === 'error')
  }, [onErrorChange, state.status])

  return state.status === 'ready' ? state.node : null
}
