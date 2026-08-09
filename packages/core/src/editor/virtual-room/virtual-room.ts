import type { PageDocument, SchemaRegistry } from '#cms'
import type { AwarenessUser } from '#sync/awareness'

import { ANONYMOUS_AWARENESS_USER } from '#sync/awareness'

import type { DocHub } from './doc-hub.js'
import type {
  ScenarioActionErrorEvent,
  ScenarioActionEvent,
  ScenarioDefinition,
} from './scenario/actions.js'
import type { ScenarioOptions, ScenarioRuntime } from './scenario/handlers.js'
import type { VirtualAwareness } from './virtual-awareness.js'
import type {
  VirtualParticipant,
  VirtualParticipantConfig,
} from './virtual-participant.js'

import { createDocHub, VirtualOrigin } from './doc-hub.js'
import { DEFAULT_SCENARIO_OPTIONS } from './scenario/handlers.js'
import { runScenario } from './scenario/player.js'
import { createRefRegistry } from './scenario/refs.js'
import { createVirtualAwareness } from './virtual-awareness.js'
import { createVirtualParticipant } from './virtual-participant.js'

export interface VirtualRoomConfig {
  doc: PageDocument<SchemaRegistry>
  participants: VirtualParticipantConfig[]
  visitor?: AwarenessUser
  options?: Partial<ScenarioOptions>
  onAction?: (event: ScenarioActionEvent) => void
  onActionError?: (event: ScenarioActionErrorEvent) => void
}

export interface VirtualRoom extends ScenarioRuntime {
  readonly awareness: VirtualAwareness
  attach: () => void
  scheduleDetach: () => void
  play: (scenario: ScenarioDefinition) => void
  stop: () => void
}

export function createVirtualRoom(config: VirtualRoomConfig): VirtualRoom {
  const awareness = createVirtualAwareness(config.doc.ydoc.clientID)
  const participants = new Map<string, VirtualParticipant>()
  for (const participant of config.participants) {
    participants.set(
      participant.id,
      createVirtualParticipant({
        config: participant,
        registry: config.doc.registry,
        documentId: config.doc.documentId,
        awareness,
      }),
    )
  }

  const controller = new AbortController()
  let hub: DocHub | null = null
  let detachTimer: ReturnType<typeof setTimeout> | null = null
  let detached = false
  let started = false

  const detach = () => {
    detachTimer = null
    if (detached) return
    detached = true
    controller.abort()
    hub?.detach()
    hub = null
    for (const participant of participants.values()) {
      participant.destroy()
    }
    awareness.destroy()
  }

  const room: VirtualRoom = {
    doc: config.doc,
    awareness,
    participants,
    refs: createRefRegistry(),
    options: { ...DEFAULT_SCENARIO_OPTIONS, ...config.options },
    signal: controller.signal,
    onAction: config.onAction,
    onActionError: config.onActionError,

    attach() {
      if (detachTimer) {
        clearTimeout(detachTimer)
        detachTimer = null
      }
      if (hub || detached) return
      hub = createDocHub(config.doc.ydoc)
      awareness.setLocalStateField(
        'user',
        config.visitor ?? ANONYMOUS_AWARENESS_USER,
      )
      for (const participant of participants.values()) {
        hub.connect(participant.ydoc, new VirtualOrigin(participant.id))
        participant.publishUser()
      }
    },

    scheduleDetach() {
      if (detached || detachTimer) return
      detachTimer = setTimeout(detach, 0)
    },

    play(scenario) {
      if (started || detached) return
      started = true
      room.attach()
      runScenario(room, scenario).catch(() => {})
    },

    stop() {
      controller.abort()
    },
  }

  return room
}
