'use client'

import { type MouseEvent, type PointerEvent, useCallback, useRef } from 'react'

import type { Editor } from '@tiptap/core'

import { previewColumn, runTableCommand } from '#tiptap/table'
import { holdPointer } from '#utils/capture-pointer.js'
import { useEscape } from '#utils/use-escape.js'

import type { ContentTarget } from './place-controls.js'
import type { ContentLayout } from './use-content-screen.js'

import {
  type ContentDrag,
  dragCommand,
  dragOf,
  resizedWidth,
} from './content-drag.js'
import { tableAt } from './content-screen.js'
import { pointIn } from './use-content-screen.js'

export interface ContentPress {
  readonly target: ContentTarget
  readonly pointerId: number
  /** Null where the target only takes clicks. */
  readonly drag: ContentDrag | null
  readonly hasMoved: boolean
}

/** How far a press moves on screen before it drags. */
const DRAG_THRESHOLD = 4

const distance = ({ start, point }: ContentDrag) =>
  Math.hypot(point.x - start.x, point.y - start.y)

/** Shows a column at its dragged width, or selects the cells dragged over. */
function follow(editor: Editor, drag: ContentDrag, { screen }: ContentLayout) {
  const table = tableAt(screen, drag.table)
  if (!table) return
  if (drag.kind.type === 'resize') {
    const width = resizedWidth(drag, table)!
    previewColumn(editor, drag.table, { column: drag.kind.column, width })
  }
  if (drag.kind.type === 'extend') {
    const command = dragCommand(drag, screen)
    if (command) runTableCommand(editor, command, drag.table)
  }
}

function drop(editor: Editor, drag: ContentDrag, { screen }: ContentLayout) {
  const command = dragCommand(drag, screen)
  if (command) runTableCommand(editor, command, drag.table)
  if (!editor.isDestroyed) editor.view.focus()
}

interface PressOptions {
  readonly press: ContentPress | null
  readonly setPress: (press: ContentPress | null) => void
  readonly editor: Editor
  readonly layer: HTMLElement | null
  readonly layout: ContentLayout | null
  readonly remeasure: () => void
  readonly onClick: (target: ContentTarget, control: HTMLElement) => void
}

/** Tells a click on a control from a drag and carries the drag out. */
export function useContentPress({
  press,
  setPress,
  editor,
  layer,
  layout,
  remeasure,
  onClick,
}: PressOptions) {
  const draggedRef = useRef(false)

  const cancel = useCallback(() => {
    if (press?.drag?.kind.type === 'resize' && !editor.isDestroyed) {
      previewColumn(editor, press.drag.table, null)
    }
    setPress(null)
    remeasure()
  }, [editor, press, setPress, remeasure])
  useEscape(press?.hasMoved === true, cancel)

  const onPointerDown = useCallback(
    (target: ContentTarget, event: PointerEvent<HTMLElement>) => {
      draggedRef.current = false
      if (event.button !== 0 || !event.isPrimary || !layer || !layout) return
      holdPointer(event)
      const point = pointIn(editor, layer, event.nativeEvent)
      setPress({
        target,
        pointerId: event.pointerId,
        drag: dragOf(target, layout.screen, point),
        hasMoved: false,
      })
    },
    [editor, layer, layout, setPress],
  )

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!press?.drag || press.pointerId !== event.pointerId) return
      if (!layer || !layout) return
      const point = pointIn(editor, layer, event.nativeEvent)
      const drag = { ...press.drag, point }
      const hasMoved =
        press.hasMoved || distance(drag) * layout.scale > DRAG_THRESHOLD
      draggedRef.current = hasMoved
      setPress({ ...press, drag, hasMoved })
      if (!hasMoved) return
      follow(editor, drag, layout)
      if (drag.kind.type === 'resize') remeasure()
    },
    [editor, layer, layout, press, setPress, remeasure],
  )

  const onPointerUp = useCallback(() => {
    if (press?.drag && press.hasMoved && layout) {
      drop(editor, press.drag, layout)
    }
    setPress(null)
  }, [editor, layout, press, setPress])

  const onClickTarget = useCallback(
    (target: ContentTarget, event: MouseEvent<HTMLElement>) => {
      event.stopPropagation()
      if (draggedRef.current) {
        draggedRef.current = false
        return
      }
      onClick(target, event.currentTarget)
    },
    [onClick],
  )

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: cancel,
    onClick: onClickTarget,
  }
}
