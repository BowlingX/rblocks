import { createStore } from 'zustand'

import type { ScenarioDefinition } from './actions.js'
import type { ScenarioRuntime } from './handlers.js'

import { createScenarioTimeline } from './timeline.js'

export interface ScenarioPlayhead {
  readonly chapters: ScenarioDefinition[]
  position: () => number
  /** Moves to `position`, in chapters: 1.5 is halfway through the second one. */
  seek: (position: number) => void
  subscribe: (listener: () => void) => () => void
}

/** Controls a scenario by position instead of time, e.g. from a scroll offset. Chapters play back to back, each as long as its longest track. */
export function createScenarioPlayhead(
  chapters: ScenarioDefinition[],
): ScenarioPlayhead {
  const position = createStore(() => 0)
  return {
    chapters,
    position: position.getState,
    seek: (next) => position.setState(next),
    subscribe: position.subscribe,
  }
}

export function followPlayhead(
  runtime: ScenarioRuntime,
  playhead: ScenarioPlayhead,
) {
  const timeline = createScenarioTimeline(runtime, playhead.chapters)
  let frame: number | null = null

  const schedule = () => {
    frame ??= requestAnimationFrame(() => {
      frame = null
      if (!timeline.seek(playhead.position())) schedule()
    })
  }

  const unsubscribe = playhead.subscribe(schedule)
  window.addEventListener('resize', schedule)
  schedule()

  return () => {
    unsubscribe()
    window.removeEventListener('resize', schedule)
    if (frame !== null) cancelAnimationFrame(frame)
    timeline.reset()
  }
}
