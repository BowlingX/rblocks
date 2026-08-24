import { useEffect, useRef } from 'react'

const INTERACTION_EVENTS = ['pointerdown', 'keydown', 'click'] as const

/** Reports user interactions with the frame document. */
export function useInteractionSignal(
  mountNode: HTMLElement | null,
  onInteraction: (() => void) | undefined,
) {
  const callbackRef = useRef(onInteraction)
  useEffect(() => {
    callbackRef.current = onInteraction
  })

  useEffect(() => {
    if (!mountNode) return
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    const notify = () => callbackRef.current?.()
    for (const type of INTERACTION_EVENTS) {
      mountNode.ownerDocument.addEventListener(type, notify, options)
    }
    return () => controller.abort()
  }, [mountNode])
}
