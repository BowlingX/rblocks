import { useSyncExternalStore } from 'react'

const POSITION_ATTRIBUTE = 'data-position'
const READY_ATTRIBUTE = 'data-ready'

export function writeScenePosition(frame: HTMLElement, position: number) {
  const value = position.toFixed(4)
  if (frame.getAttribute(POSITION_ATTRIBUTE) !== value) {
    frame.setAttribute(POSITION_ATTRIBUTE, value)
  }
}

export function markSceneReady() {
  window.frameElement?.setAttribute(READY_ATTRIBUTE, '')
}

function readFramePosition() {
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
