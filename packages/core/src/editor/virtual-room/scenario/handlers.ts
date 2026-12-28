import type { PageDocument, SchemaRegistry } from '#cms'
import type { FrameRole } from '#viewport'

import { getActiveEditorCanvasStore } from '#editor/canvas/active-editor-canvas-store.js'
import { getActiveEditorStore } from '#editor/editor-store-context.jsx'
import { getSelectionInfo } from '#editor/selection.js'

import type { VirtualParticipant } from '../virtual-participant.js'
import type {
  NodeRef,
  PointerAction,
  ScenarioAction,
  ScenarioActionErrorEvent,
  ScenarioActionEvent,
} from './actions.js'
import type { RefRegistry } from './refs.js'

import { contentPointForNode, movePointer } from './pointer.js'
import { delay } from './timing.js'
import { typeIntoField } from './typing.js'

export interface ScenarioRuntime {
  doc: PageDocument<SchemaRegistry>
  participants: ReadonlyMap<string, VirtualParticipant>
  refs: RefRegistry
  frame: FrameRole
  signal: AbortSignal
  onAction?: (event: ScenarioActionEvent) => void
  onActionError?: (event: ScenarioActionErrorEvent) => void
}

export interface ActionContext extends ScenarioRuntime {
  participant: VirtualParticipant
}

const ROOT_PARENT = 'root'
const POLL_INTERVAL_MS = 100
export const NODE_WAIT_MS = 4_000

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

type FrameScope = Pick<ScenarioRuntime, 'refs' | 'frame'>

function isBefore(a: Node | null, b: Node | null) {
  if (!a || !b) return false
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

/** The frame of the role on this canvas; the only one where it shows no second. */
export function canvasFrame(role: FrameRole) {
  const { iframes } = getActiveEditorStore().getState()
  const [first, second] = [...iframes.values()].toSorted((a, b) =>
    isBefore(a.iframeRef.current, b.iframeRef.current) ? -1 : 1,
  )
  return (role === 'secondary' ? second : null) ?? first ?? null
}

export function nodeInFrame({ refs, frame }: FrameScope, ref: NodeRef) {
  const iframe = canvasFrame(frame)
  const nodeId = refs.resolve(ref)
  return iframe && nodeId
    ? getSelectionInfo(getActiveEditorStore().getState(), iframe.id, nodeId)
    : null
}

export function pointerTarget(
  { refs, frame }: FrameScope,
  to: PointerAction['to'],
) {
  if (typeof to !== 'string') return to
  const iframe = canvasFrame(frame)?.iframeRef.current
  const nodeId = refs.resolve(to)
  return iframe && nodeId
    ? contentPointForNode(getActiveEditorStore(), iframe, nodeId)
    : null
}

function awaitNode<T>(
  context: ActionContext,
  ref: NodeRef,
  read: () => T | null,
) {
  return context.refs.resolve(ref)
    ? pollUntil(context, NODE_WAIT_MS, read)
    : null
}

function editableNode({ refs, participant }: ActionContext, ref: NodeRef) {
  const nodeId = refs.resolve(ref)
  return nodeId && participant.doc.getNode(nodeId) ? nodeId : null
}

function editNode(
  context: ActionContext,
  ref: NodeRef,
  edit: (nodeId: string) => void,
) {
  const nodeId = editableNode(context, ref)
  if (!nodeId) return
  const hold = context.participant.presence.hold([{ node: nodeId }])
  try {
    edit(nodeId)
  } finally {
    hold.settle()
  }
}

export const EDITS: {
  [K in 'add' | 'props' | 'name']: (
    context: ActionContext,
    action: Extract<ScenarioAction, { type: K }>,
  ) => void
} = {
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
    editNode(context, action.node, (nodeId) => {
      for (const [path, value] of Object.entries(action.values)) {
        context.participant.doc.setNodeField(nodeId, path, value)
      }
    })
  },

  name(context, action) {
    editNode(context, action.node, (nodeId) => {
      context.participant.doc.setNodeName(nodeId, action.name)
    })
  },
}

export const HANDLERS: {
  [K in ScenarioAction['type']]: (
    context: ActionContext,
    action: Extract<ScenarioAction, { type: K }>,
  ) => Promise<void> | void
} = {
  ...EDITS,

  async wait(context, action) {
    await delay(action.ms, context.signal)
  },

  async waitFor(context, action) {
    await pollUntil(context, action.timeoutMs ?? null, () =>
      context.refs.resolve(action.ref),
    )
  },

  async type(context, action) {
    const { doc, presence } = context.participant
    const nodeId = editableNode(context, action.node)
    if (!nodeId) return
    const hold = presence.hold([{ node: nodeId, path: action.path }])
    try {
      await typeIntoField({ doc, signal: context.signal }, nodeId, action)
    } finally {
      hold.settle()
    }
  },

  async pointer(context, action) {
    const { to, durationMs } = action
    const target =
      typeof to === 'string'
        ? await awaitNode(context, to, () => pointerTarget(context, to))
        : to
    if (target) await movePointer(context, target, durationMs)
  },

  pointerAway(context) {
    context.participant.pointer.publish(null)
  },

  async reveal(context, { node, align }) {
    const info = await awaitNode(context, node, () =>
      nodeInFrame(context, node),
    )
    if (!info) return
    getActiveEditorCanvasStore()
      ?.store.getState()
      .scrollToRect(info.rect, { align })
  },

  fit() {
    getActiveEditorCanvasStore()?.store.getState().fitToContent()
  },

  async select(context, { node }) {
    const { setSelected } = getActiveEditorStore().getState()
    if (node === null) {
      setSelected(null)
      return
    }
    const info = await awaitNode(context, node, () =>
      nodeInFrame(context, node),
    )
    if (info) setSelected(info)
  },

  toggle(_context, action) {
    action.onChange(true)
  },
}
