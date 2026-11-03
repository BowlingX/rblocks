'use client'

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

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

import { useBridge } from './bridge-context.js'

type PageEvent = EventType<PageMessages>

/** Reports `measure` on `type` at most once per frame after an invalidation, when it changed; returns the invalidation. */
export function useFrameChannel<T extends PageEvent>(
  type: T,
  measure: () => PayloadInput<PageMessages, T>,
) {
  const { runtime } = useBridge()
  const measureRef = useRef(measure)
  useLayoutEffect(() => {
    measureRef.current = measure
  })
  const channelRef = useRef<FrameChannel | null>(null)
  useEffect(() => {
    const channel = runtime.scheduler.channel(type, () => measureRef.current())
    channelRef.current = channel
    return () => {
      channel.dispose()
      if (channelRef.current === channel) channelRef.current = null
    }
  }, [runtime, type])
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
export function useBridgeHandlers(handlers: MessageHandlers<NativeMessages>) {
  const { runtime } = useBridge()
  useEffect(() => runtime.handle(handlers), [runtime, handlers])
}

/** Throws the `read_only` answer while native has turned editing off. */
export function useEditGuard() {
  const { configure } = useBridge()
  const readOnly = configure.readOnly
  return useCallback(() => {
    if (readOnly) {
      throw new BridgeError({ code: 'read_only', message: 'Editing is off' })
    }
  }, [readOnly])
}
