import type { PageDocument, SchemaRegistry } from '#cms'
import type { EditingTarget } from '#sync/awareness'

import type { VirtualParticipant } from '../virtual-participant.js'
import type {
  ScenarioAction,
  ScenarioActionErrorEvent,
  ScenarioActionEvent,
} from './actions.js'
import type { RefRegistry } from './refs.js'

import { getActiveEditorCanvasStore } from '../../canvas/editor-canvas-context.js'
import { getActiveEditorStore } from '../../editor-store-context.js'
import { getSelectionInfo } from '../../selection.js'
import { contentPointForNode, movePointer } from './pointer.js'
import { delay } from './timing.js'
import { typeIntoField } from './typing.js'

export interface ScenarioOptions {
  reducedMotion: boolean
}

export const DEFAULT_SCENARIO_OPTIONS: ScenarioOptions = {
  reducedMotion: false,
}

export interface ScenarioRuntime {
  doc: PageDocument<SchemaRegistry>
  participants: ReadonlyMap<string, VirtualParticipant>
  refs: RefRegistry
  options: ScenarioOptions
  signal: AbortSignal
  onAction?: (event: ScenarioActionEvent) => void
  onActionError?: (event: ScenarioActionErrorEvent) => void
}

export interface ActionContext extends ScenarioRuntime {
  participant: VirtualParticipant
}

const ROOT_PARENT = 'root'
const POLL_INTERVAL_MS = 100
const REDUCED_WAIT_MAX_MS = 300
const NODE_WAIT_MS = 4_000

function deadlineOf(timeoutMs: number | null) {
  return timeoutMs === null ? null : Date.now() + timeoutMs
}

function isExpired(deadline: number | null) {
  return deadline !== null && Date.now() >= deadline
}

async function pollUntil<T>(
  context: ActionContext,
  timeoutMs: number | null,
  read: () => T | null,
) {
  const deadline = deadlineOf(timeoutMs)
  for (;;) {
    const value = read()
    if (value !== null) return value
    if (isExpired(deadline)) return null
    // oxlint-disable-next-line no-await-in-loop
    await delay(POLL_INTERVAL_MS, context.signal)
  }
}

function ownerNodeId(target: string) {
  const separator = target.indexOf(':')
  return separator === -1 ? target : target.slice(0, separator)
}

function motionContext(context: ActionContext) {
  return {
    participant: context.participant,
    signal: context.signal,
    reducedMotion: context.options.reducedMotion,
  }
}

function resolveNodePoint(context: ActionContext, ref: string) {
  const nodeId = context.refs.resolve(ref)
  if (!nodeId) return null
  return pollUntil(context, NODE_WAIT_MS, () =>
    contentPointForNode(getActiveEditorStore(), nodeId),
  )
}

function nodeTarget(nodeId: string) {
  return [{ node: nodeId }]
}

async function editHeldNode(
  context: ActionContext,
  node: string,
  targetsOf: (nodeId: string) => EditingTarget[],
  edit: (nodeId: string) => Promise<void> | void,
) {
  const nodeId = context.refs.resolve(node)
  if (!nodeId || !context.participant.doc.getNode(nodeId)) return
  const hold = context.participant.presence.hold(targetsOf(nodeId))
  try {
    await edit(nodeId)
  } finally {
    hold.settle()
  }
}

function selectionRectForNode(nodeId: string) {
  const { transformedElementRef, iframes } = getActiveEditorStore().getState()
  if (!transformedElementRef) return null
  for (const iframeId of iframes.keys()) {
    const info = getSelectionInfo(
      transformedElementRef,
      iframes,
      iframeId,
      nodeId,
    )
    if (info) return info.rect
  }
  return null
}

export const HANDLERS: {
  [K in ScenarioAction['type']]: (
    context: ActionContext,
    action: Extract<ScenarioAction, { type: K }>,
  ) => Promise<void> | void
} = {
  async wait(context, action) {
    const ms = context.options.reducedMotion
      ? Math.min(action.ms, REDUCED_WAIT_MAX_MS)
      : action.ms
    await delay(ms, context.signal)
  },

  async waitFor(context, action) {
    await pollUntil(context, action.timeoutMs ?? null, () =>
      context.refs.resolve(action.ref),
    )
  },

  add(context, action) {
    const doc = context.participant.doc
    const parent = context.refs.resolve(action.parent)
    if (!parent) return
    const owner = ownerNodeId(parent)
    if (owner !== ROOT_PARENT && !doc.getNode(owner)) return
    const hold = context.participant.presence.hold(
      owner === ROOT_PARENT ? [] : [{ node: owner }],
    )
    try {
      const created = doc.addNode(parent, action.component, action.props)
      if (action.as) context.refs.set(action.as, created)
      if (action.name) doc.setNodeName(created, action.name)
      hold.extend([{ node: created }])
    } finally {
      hold.settle()
    }
  },

  props(context, action) {
    return editHeldNode(context, action.node, nodeTarget, (nodeId) => {
      for (const [path, value] of Object.entries(action.values)) {
        context.participant.doc.setNodeField(nodeId, path, value)
      }
    })
  },

  type(context, action) {
    return editHeldNode(
      context,
      action.node,
      (nodeId) => [{ node: nodeId, path: action.path }],
      (nodeId) =>
        typeIntoField(
          {
            doc: context.participant.doc,
            signal: context.signal,
            reducedMotion: context.options.reducedMotion,
          },
          nodeId,
          action,
        ),
    )
  },

  name(context, action) {
    return editHeldNode(context, action.node, nodeTarget, (nodeId) => {
      context.participant.doc.setNodeName(nodeId, action.name)
    })
  },

  async pointer(context, action) {
    const target =
      typeof action.to === 'string'
        ? await resolveNodePoint(context, action.to)
        : action.to
    if (!target) return
    await movePointer(motionContext(context), target, action.durationMs)
  },

  pointerAway(context) {
    context.participant.pointer.publish(null)
  },

  async reveal(context, action) {
    const nodeId = context.refs.resolve(action.node)
    if (!nodeId) return
    const rect = await pollUntil(context, NODE_WAIT_MS, () =>
      selectionRectForNode(nodeId),
    )
    if (!rect) return
    getActiveEditorCanvasStore()?.store.getState().scrollToRect(rect)
  },

  fit() {
    getActiveEditorCanvasStore()?.store.getState().fitToContent()
  },
}
