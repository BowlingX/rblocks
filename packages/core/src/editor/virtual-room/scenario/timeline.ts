import type { EditingHold } from '#sync/awareness'

import { undoableEdit } from '#cms/document.js'
import { getActiveEditorStore } from '#editor/editor-store-context.jsx'
import { selectionFor } from '#editor/selection.js'
import { clamp } from '#ui/canvas'

import type {
  PointerAction,
  ScenarioAction,
  ScenarioDefinition,
} from './actions.js'
import type { ActionContext, ScenarioRuntime } from './handlers.js'

import { type CameraTrack, createCameraTrack } from './camera-track.js'
import { EDITS, NODE_WAIT_MS, nodeInFrame, pointerTarget } from './handlers.js'
import { entryPointFor, pointerPathPoint } from './pointer.js'
import { ensureTypingTarget, typingDurationMs } from './typing.js'

const POINTER_MS = 600
const CAMERA_MS = 600

/** Clips without a length at the end of a chapter still belong to it. */
const LAST_START = 1 - 1e-6

const SCRUB_ORIGIN = Symbol('rblocks/virtual-room/scrub')

type ActionOf<K extends ScenarioAction['type']> = Extract<
  ScenarioAction,
  { type: K }
>

interface Clip {
  participant: string
  action: ScenarioAction
  start: number
  end: number
}

interface RunningClip {
  /** Applies the clip at `progress`; false while its node is not on the canvas yet. */
  update?: (progress: number) => boolean
  revert?: () => void
}

interface ClipContext extends ActionContext {
  camera: CameraTrack
}

type Starters = {
  [K in ScenarioAction['type']]: (
    context: ClipContext,
    action: ActionOf<K>,
  ) => RunningClip
}

const DURATIONS: {
  [K in ScenarioAction['type']]?: (action: ActionOf<K>) => number
} = {
  wait: ({ ms }) => ms,
  waitFor() {
    throw new Error('A scrubbed scenario cannot use waitFor; use wait')
  },
  type: typingDurationMs,
  pointer: ({ durationMs }) => durationMs ?? POINTER_MS,
  reveal({ align = 'nearest' }) {
    if (align !== 'nearest') return CAMERA_MS
    throw new Error('A scrubbed scenario needs an align other than nearest')
  },
  fit: () => CAMERA_MS,
}

function durationOf(action: ScenarioAction) {
  return DURATIONS[action.type]?.(action as never) ?? 0
}

function chapterClips(chapter: ScenarioDefinition, index: number): Clip[] {
  const timed = chapter.tracks.flatMap(({ participant, script }) => {
    let clock = 0
    return Array.from(script(), (action) => {
      const start = clock
      clock += durationOf(action)
      return { participant, action, start, end: clock }
    })
  })
  const length = Math.max(1, ...timed.map((clip) => clip.end))
  return timed
    .map(({ participant, action, start, end }) => ({
      participant,
      action,
      start: index + Math.min(start / length, LAST_START),
      end: index + end / length,
    }))
    .toSorted((a, b) => a.start - b.start)
}

function undoable<T>({ participant: { doc } }: ActionContext, edit: () => T) {
  const { undoManager } = doc
  const depth = undoManager.undoStack.length
  const result = undoableEdit(doc, edit)
  undoManager.stopCapturing()
  const undo = () => {
    const earlier = undoManager.undoStack.splice(0, depth)
    while (undoManager.undoStack.length > 0) undoManager.undo()
    undoManager.undoStack.unshift(...earlier)
  }
  return { result, undo }
}

function startEdit(
  context: ActionContext,
  action: ActionOf<keyof typeof EDITS>,
) {
  const { undo } = undoable(context, () =>
    EDITS[action.type](context, action as never),
  )
  return { revert: undo }
}

function startTyping(
  context: ActionContext,
  action: ActionOf<'type'>,
): RunningClip {
  const { doc, presence } = context.participant
  const nodeId = context.refs.resolve(action.node)
  if (!nodeId) return {}

  const { result: text, undo } = undoable(context, () =>
    ensureTypingTarget(doc, nodeId, action.path, action.seed),
  )
  if (!text) return { revert: undo }

  const characters = [...action.text]
  const offset = text.length
  let typed = ''
  let hold: EditingHold | null = null

  const write = (next: string) => {
    doc.ydoc.transact(() => {
      if (next.length > typed.length) {
        text.insert(offset + typed.length, next.slice(typed.length))
      } else if (next.length < typed.length) {
        text.delete(offset + next.length, typed.length - next.length)
      }
    }, SCRUB_ORIGIN)
    typed = next
  }

  const settle = () => {
    hold?.settle()
    hold = null
  }

  return {
    update(progress) {
      write(
        characters.slice(0, Math.round(progress * characters.length)).join(''),
      )
      if (progress === 1) settle()
      else hold ??= presence.hold([{ node: nodeId, path: action.path }])
      return true
    },
    revert() {
      write('')
      settle()
      undo()
    },
  }
}

function isAdded({ refs }: ActionContext, target: PointerAction['to']) {
  return typeof target !== 'string' || refs.resolve(target) !== null
}

const STARTERS: Starters = {
  wait: () => ({}),
  waitFor: () => ({}),
  add: startEdit,
  props: startEdit,
  name: startEdit,
  type: startTyping,

  pointer(context, action) {
    if (!isAdded(context, action.to)) return {}
    const { pointer } = context.participant
    const origin = pointer.last()
    return {
      update(progress) {
        const target = pointerTarget(context, action.to)
        if (!target) return false
        const from = origin ?? entryPointFor(target)
        pointer.publish(pointerPathPoint(from, target, progress))
        return true
      },
      revert: () => pointer.publish(origin),
    }
  },

  pointerAway({ participant: { pointer } }) {
    const origin = pointer.last()
    return {
      update() {
        pointer.publish(null)
        return true
      },
      revert: () => pointer.publish(origin),
    }
  },

  select(context, action) {
    if (action.node !== null && !isAdded(context, action.node)) return {}
    const store = getActiveEditorStore()
    const { selectedIframeId, selectedNodeId } = store.getState()
    return {
      update() {
        const { node } = action
        const info = node === null ? null : nodeInFrame(context, node)
        if (node !== null && !info) return false
        store.getState().setSelected(info)
        return true
      },
      revert() {
        const state = store.getState()
        state.setSelected(
          selectedIframeId && selectedNodeId
            ? selectionFor(state, selectedIframeId, selectedNodeId)
            : null,
        )
      },
    }
  },

  reveal(context, action) {
    return isAdded(context, action.node) ? context.camera.start(action) : {}
  },

  fit: ({ camera }, action) => camera.start(action),

  toggle(_context, { onChange }) {
    onChange(true)
    return { revert: () => onChange(false) }
  },
}

function progressOf({ start, end }: Clip, position: number) {
  return end > start ? clamp((position - start) / (end - start), 0, 1) : 1
}

interface BegunClip extends RunningClip {
  clip: Clip
  progress: number | null
  waitsUntil: number | null
}

export interface ScenarioTimeline {
  /** False while the canvas still has to catch up with `position`. */
  seek: (position: number) => boolean
  reset: () => void
}

export function createScenarioTimeline(
  runtime: ScenarioRuntime,
  chapters: ScenarioDefinition[],
): ScenarioTimeline {
  const clips = chapters.flatMap((chapter, index) =>
    chapterClips(chapter, index),
  )
  const begun: BegunClip[] = []
  const camera = createCameraTrack(runtime)

  const attempt = <T>({ participant, action }: Clip, run: () => T) => {
    try {
      return run()
    } catch (error) {
      runtime.onActionError?.({ participant, action, error })
      return null
    }
  }

  const begin = (clip: Clip): BegunClip => {
    const { action } = clip
    const participant = runtime.participants.get(clip.participant)
    const running =
      participant &&
      attempt(clip, () =>
        STARTERS[action.type](
          { ...runtime, participant, camera },
          action as never,
        ),
      )
    return { ...running, clip, progress: null, waitsUntil: null }
  }

  const update = (entry: BegunClip, progress: number) => {
    const applied = attempt(entry.clip, () => entry.update?.(progress) ?? true)
    if (applied === null) entry.update = undefined
    if (applied !== false) return true
    entry.waitsUntil ??= Date.now() + NODE_WAIT_MS
    return Date.now() >= entry.waitsUntil
  }

  const apply = (entry: BegunClip, position: number) => {
    const progress = progressOf(entry.clip, position)
    if (entry.progress !== progress) {
      entry.progress = update(entry, progress) ? progress : null
    }
    return entry.progress !== null
  }

  /** Stops at a clip that waits for its node: the ones after it start from the state it leaves. */
  const beginUntil = (position: number) => {
    for (const clip of clips.slice(begun.length)) {
      if (clip.start >= position) return true
      const entry = begin(clip)
      begun.push(entry)
      if (!apply(entry, position)) return false
    }
    return true
  }

  const rewind = (position: number) => {
    while (begun.length > 0 && begun.at(-1)!.clip.start >= position) {
      const { clip, revert } = begun.pop()!
      attempt(clip, () => revert?.())
    }
  }

  return {
    seek(position) {
      rewind(position)
      const applied = begun.map((entry) => apply(entry, position))
      const settled = applied.every(Boolean) && beginUntil(position)
      return camera.apply(position) && settled
    },
    reset: () => rewind(0),
  }
}
