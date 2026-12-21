import type { ScenarioPlayhead } from '@rblocks/core/editor/virtual-room'

const POSITION_ATTRIBUTE = 'data-position'
const READY_ATTRIBUTE = 'data-ready'

export function writeScenePosition(frame: HTMLElement, position: number) {
  frame.setAttribute(POSITION_ATTRIBUTE, position.toFixed(4))
}

export function markSceneReady() {
  window.frameElement?.setAttribute(READY_ATTRIBUTE, '')
}

export function followFramePosition(playhead: ScenarioPlayhead) {
  const frame = window.frameElement
  if (!frame) return
  const read = () => {
    playhead.seek(Number(frame.getAttribute(POSITION_ATTRIBUTE) ?? 0))
  }
  const observer = new MutationObserver(read)
  observer.observe(frame, { attributeFilter: [POSITION_ATTRIBUTE] })
  read()
  return () => observer.disconnect()
}
