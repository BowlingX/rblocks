import type { ScenarioDefinition, ScenarioTrack } from './actions.js'
import type { ActionContext, ScenarioRuntime } from './handlers.js'

import { HANDLERS } from './handlers.js'

async function runTrack(
  runtime: ScenarioRuntime,
  track: ScenarioTrack,
): Promise<void> {
  const participant = runtime.participants.get(track.participant)
  if (!participant) return
  const context: ActionContext = { ...runtime, participant }
  const script = track.script()
  try {
    for (const action of script) {
      if (runtime.signal.aborted) return
      try {
        runtime.onAction?.({ participant: track.participant, action })
        // oxlint-disable-next-line no-await-in-loop
        await HANDLERS[action.type](context, action as never)
      } catch (error) {
        if (runtime.signal.aborted) return
        runtime.onActionError?.({
          participant: track.participant,
          action,
          error,
        })
      }
    }
  } finally {
    script.return()
    participant.pointer.publish(null)
  }
}

export async function runScenario(
  runtime: ScenarioRuntime,
  scenario: ScenarioDefinition,
): Promise<void> {
  await Promise.all(scenario.tracks.map((track) => runTrack(runtime, track)))
}
