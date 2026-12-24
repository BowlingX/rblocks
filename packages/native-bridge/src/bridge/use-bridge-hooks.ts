'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'

import type {
  EventType,
  NativeMessages,
  PageMessages,
  PayloadInput,
} from '#protocol'

import {
  BridgeError,
  type FrameChannel,
  type MessageHandlers,
} from '#transport'

import { useBridge, useBridgeRuntime } from './bridge-context.js'

type PageEvent = EventType<PageMessages>
type Handlers = MessageHandlers<NativeMessages>

/** Reports `measure` on `type` at most once per frame after an invalidation, when it changed; returns the invalidation. */
export function useFrameChannel<T extends PageEvent>(
  type: T,
  measure: () => PayloadInput<PageMessages, T>,
  {
    sent,
    subject,
  }: {
    sent?: PayloadInput<PageMessages, T> | undefined
    subject?: string
  } = {},
) {
  const runtime = useBridgeRuntime()
  const measureRef = useRef(measure)
  const sentRef = useRef(sent)
  useLayoutEffect(() => {
    measureRef.current = measure
  })
  const channelRef = useRef<FrameChannel | null>(null)
  useEffect(() => {
    const channel = runtime.scheduler.channel(
      type,
      () => measureRef.current(),
      {
        sent: sentRef.current,
        ...(subject !== undefined && { subject }),
      },
    )
    channelRef.current = channel
    return () => {
      channel.dispose()
      if (channelRef.current === channel) channelRef.current = null
    }
  }, [runtime, type, subject])
  return useCallback(() => channelRef.current?.invalidate(), [])
}

/** Reports `value` on `type` whenever it changes. */
export function useReportedValue<T extends PageEvent>(
  type: T,
  value: PayloadInput<PageMessages, T>,
) {
  const invalidate = useFrameChannel(type, () => value)
  useEffect(invalidate, [invalidate, value])
}

/** Answers native's messages of these types while mounted; keep `handlers` stable. */
export function useBridgeHandlers(handlers: Handlers) {
  const runtime = useBridgeRuntime()
  useEffect(() => runtime.handle(handlers), [runtime, handlers])
}

function refuseEditing(): never {
  throw new BridgeError({ code: 'read_only', message: 'Editing is off' })
}

function refusedWhile(readOnly: boolean, handlers: Handlers): Handlers {
  if (!readOnly) return handlers
  return Object.fromEntries(
    Object.keys(handlers).map((type) => [type, refuseEditing]),
  ) as Handlers
}

/** {@link useBridgeHandlers} for edits: answers `read_only` instead while native has turned editing off. */
export function useEditHandlers(handlers: Handlers) {
  const { readOnly } = useBridge().configure
  useBridgeHandlers(
    useMemo(() => refusedWhile(readOnly, handlers), [readOnly, handlers]),
  )
}
