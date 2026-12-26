import { type RefObject, useCallback, useSyncExternalStore } from 'react'

const POSITION_ATTRIBUTE = 'data-position'
const READY_ATTRIBUTE = 'data-ready'
const INTRO_ATTRIBUTE = 'data-intro'

export function writeScenePosition(frame: HTMLElement, position: number) {
  const value = position.toFixed(4)
  if (frame.getAttribute(POSITION_ATTRIBUTE) !== value) {
    frame.setAttribute(POSITION_ATTRIBUTE, value)
  }
}

export function markSceneReady() {
  window.frameElement?.setAttribute(READY_ATTRIBUTE, '')
}

/** Tells the homepage whether the scene shows the intro, which takes over from the homepage's own. */
export function markSceneIntro(shown: boolean) {
  window.frameElement?.toggleAttribute(INTRO_ATTRIBUTE, shown)
}

/** How many of the scenes in an element are ready. */
export function useReadyScenes(ref: RefObject<HTMLElement | null>) {
  const observe = useCallback(
    (onChange: () => void) => {
      const observer = new MutationObserver(onChange)
      if (ref.current)
        observer.observe(ref.current, {
          subtree: true,
          attributeFilter: [READY_ATTRIBUTE],
        })
      return () => observer.disconnect()
    },
    [ref],
  )
  return useSyncExternalStore(
    observe,
    () =>
      ref.current?.querySelectorAll(`iframe[${READY_ATTRIBUTE}]`).length ?? 0,
    () => 0,
  )
}

export function readFramePosition() {
  return Number(window.frameElement?.getAttribute(POSITION_ATTRIBUTE) ?? 0)
}

function observeFramePosition(onChange: () => void) {
  const frame = window.frameElement
  if (!frame) return () => {}
  const observer = new MutationObserver(onChange)
  observer.observe(frame, { attributeFilter: [POSITION_ATTRIBUTE] })
  return () => observer.disconnect()
}

export function followFramePosition(seek: (position: number) => void) {
  const read = () => seek(readFramePosition())
  read()
  return observeFramePosition(read)
}

/** What `select` makes of the position, so that a component renders only when that changes. */
export function useFramePosition<
  TValue extends string | number | boolean | null,
>(select: (position: number) => TValue) {
  return useSyncExternalStore(
    observeFramePosition,
    () => select(readFramePosition()),
    () => select(0),
  )
}
