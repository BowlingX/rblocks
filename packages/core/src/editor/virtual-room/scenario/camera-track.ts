import type { CanvasView, InfiniteCanvasRef, Transform } from '#ui/canvas'

import { getActiveEditorCanvasStore } from '#editor/canvas/active-editor-canvas-store.js'
import { mixTransforms } from '#ui/canvas'

import type { FitAction, RevealAction } from './actions.js'
import type { ScenarioRuntime } from './handlers.js'

import { canvasFrame, nodeInFrame } from './handlers.js'
import { easeInOutCubic } from './pointer.js'

const RELAYOUT_MS = 600

interface CameraShot {
  action: RevealAction | FitAction | null
  progress: number
}

function sameTransform(a: Transform, b: Transform) {
  return (
    Math.abs(a.x - b.x) < 0.1 &&
    Math.abs(a.y - b.y) < 0.1 &&
    Math.abs(a.scale - b.scale) < 0.0001
  )
}

/** The camera of a scrubbed scenario. It starts on the width of the room's frame and is always measured from the current layout, so it also follows windows and sidebars that resize. */
export function createCameraTrack(
  runtime: Pick<ScenarioRuntime, 'refs' | 'frame'>,
) {
  const shots: CameraShot[] = [{ action: null, progress: 1 }]
  let appliedKey = ''
  let relayoutUntil = 0

  const viewOf = ({ action }: CameraShot): CanvasView | null => {
    if (action?.type === 'fit') return 'content'
    const rect = action
      ? nodeInFrame(runtime, action.node)?.rect
      : canvasFrame(runtime.frame)?.iframeRef.current?.getBoundingClientRect()
    if (!rect) return null
    return { rect, align: action?.align === 'start' ? 'start' : 'width' }
  }

  const measure = (canvas: InfiniteCanvasRef, shot: CameraShot) => {
    const view = viewOf(shot)
    return view && canvas.measureView(view)
  }

  const measureShots = (canvas: InfiniteCanvasRef) => {
    let index = shots.length - 1
    let target = measure(canvas, shots[index]!)
    while (!target && index > 0) target = measure(canvas, shots[--index]!)
    const { progress } = shots[index]!
    if (!target || progress === 1) return target
    const from = measure(canvas, shots[index - 1]!)
    return from && mixTransforms(from, target, easeInOutCubic(progress))
  }

  return {
    start(action: RevealAction | FitAction) {
      const shot: CameraShot = { action, progress: 0 }
      shots.push(shot)
      return {
        update(progress: number) {
          shot.progress = progress
          return viewOf(shot) !== null
        },
        revert() {
          shots.pop()
        },
      }
    },

    /** False while the layout can still move the camera. */
    apply(position: number) {
      const canvas = getActiveEditorCanvasStore()?.canvasRef.current
      const target = canvas && measureShots(canvas)
      if (!target) return false
      if (!sameTransform(target, canvas.getTransform())) {
        canvas.animateTo(target.x, target.y, target.scale, true)
      }
      const key = [position, window.innerWidth, window.innerHeight].join()
      if (key !== appliedKey) {
        appliedKey = key
        relayoutUntil = performance.now() + RELAYOUT_MS
      }
      return performance.now() > relayoutUntil
    },
  }
}

export type CameraTrack = ReturnType<typeof createCameraTrack>
