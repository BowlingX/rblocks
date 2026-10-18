'use client'

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'

import type { SchemaRegistry } from '#cms/document/types.js'

import { diagnostics } from '#observability'

import {
  type PrepareStaticRenderOptions,
  prepareStaticRender,
} from './client-render.js'

export interface ClientStaticRendererProps<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> extends PrepareStaticRenderOptions<TRegistry> {
  /** Reports readiness whenever a prepare settles, so hosts can gate reveal animations; reports false on unmount. */
  onReadyChange?: (ready: boolean) => void
  /** Reports a thrown prepare, so hosts can swap in their own error state. */
  onError?: () => void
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
      diagnostics.error({ err: error }, 'Static preview render failed')
      return { status: 'error' }
    },
  )
}

type RenderCallbacks = Pick<
  ClientStaticRendererProps,
  'onReadyChange' | 'onError'
>

function useStaticRenderResult<TRegistry extends SchemaRegistry>(
  {
    document,
    registry,
    resolve,
    resolveDocumentHref,
  }: PrepareStaticRenderOptions<TRegistry>,
  callbacks: RenderCallbacks,
): RenderState {
  const callbacksRef = useRef(callbacks)
  useEffect(() => {
    callbacksRef.current = callbacks
  })
  useEffect(() => () => callbacksRef.current.onReadyChange?.(false), [])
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
      if (cancelled) return
      setState(resolved)
      const { onReadyChange, onError } = callbacksRef.current
      onReadyChange?.(resolved.status === 'ready')
      if (resolved.status === 'error') onError?.()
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
  onError,
  ...options
}: ClientStaticRendererProps<TRegistry>) {
  const state = useStaticRenderResult(options, { onReadyChange, onError })

  return state.status === 'ready' ? state.node : null
}
