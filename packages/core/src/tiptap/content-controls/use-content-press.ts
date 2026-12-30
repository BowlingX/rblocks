'use client'

import {
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'

import type { Editor } from '@tiptap/core'

import { isEqual } from 'es-toolkit'

import { previewColumn, runTableCommand } from '#tiptap/table'
import { holdPointer } from '#utils/capture-pointer.js'
import { useEscape } from '#utils/use-escape.js'

import type { ContentControl } from './place-controls.js'
import type { ContentLayout } from './use-content-screen.js'

import {
  type ContentDrag,
  dragCommand,
  draggedTable,
  dragOf,
  resizedWidth,
} from './content-drag.js'
import { pointIn } from './use-content-screen.js'

export interface ContentPress {
  /** As it was pressed. */
  readonly control: ContentControl
  readonly pointerId: number
  /** Null where the target only takes clicks. */
  readonly drag: ContentDrag | null
  readonly hasMoved: boolean
}

/** How far a press moves on screen before it drags. */
const DRAG_THRESHOLD = 4

const distance = ({ start, point }: ContentDrag) =>
  Math.hypot(point.x - start.x, point.y - start.y)

function endPreview(editor: Editor, drag: ContentDrag | null | undefined) {
  if (drag?.type === 'resize') previewColumn(editor, drag.table, null)
}

/** Shows a column at its dragged width, or selects the cells dragged over. */
function follow(
  editor: Editor,
  drag: ContentDrag,
  before: ContentDrag | null,
  { screen }: ContentLayout,
) {
  const table = draggedTable(drag, screen)
  if (!table) {
    endPreview(editor, drag)
    return
  }
  if (drag.type === 'resize') {
    const width = resizedWidth(drag, table)
    previewColumn(editor, drag.table, { column: drag.column, width })
  }
  if (drag.type === 'extend') {
    const command = dragCommand(drag, screen)
    const isSame = before && isEqual(command, dragCommand(before, screen))
    if (command && !isSame) runTableCommand(editor, command, drag.table)
  }
}

function drop(editor: Editor, drag: ContentDrag, { screen }: ContentLayout) {
  const command = dragCommand(drag, screen)
  if (command) runTableCommand(editor, command, drag.table)
  else endPreview(editor, drag)
  if (!editor.isDestroyed) editor.view.focus()
}

interface PressOptions {
  readonly press: ContentPress | null
  readonly setPress: (press: ContentPress | null) => void
  readonly editor: Editor
  readonly layer: HTMLElement | null
  readonly layout: ContentLayout | null
  readonly onClick: (control: ContentControl) => void
}

type Latest = Pick<PressOptions, 'press' | 'layout' | 'onClick'>

/** The press as the pointer is at `point` now. */
function movedTo(
  press: ContentPress & { drag: ContentDrag },
  point: ContentDrag['point'],
  scale: number,
) {
  const drag = { ...press.drag, point }
  const hasMoved = press.hasMoved || distance(drag) * scale > DRAG_THRESHOLD
  return { ...press, drag, hasMoved }
}

const isDragging = (
  press: ContentPress | null,
): press is ContentPress & { drag: ContentDrag } => !!press?.drag

/** Lets go of the press on Escape, and of a resized column's preview with the editor. */
function usePressCancel(
  { press, setPress, editor }: PressOptions,
  latestRef: RefObject<Latest>,
) {
  const cancel = useCallback(() => {
    endPreview(editor, latestRef.current.press?.drag)
    setPress(null)
  }, [editor, latestRef, setPress])
  useEscape(
    press?.hasMoved === true,
    cancel,
    press && editor.view.dom.ownerDocument.defaultView,
  )
  useEffect(
    () => () => endPreview(editor, latestRef.current.press?.drag),
    [editor, latestRef],
  )
  return cancel
}

/** Tells a click on a control from a drag and carries the drag out; the handlers stay the same. */
export function useContentPress(options: PressOptions) {
  const { press, setPress, editor, layer, layout, onClick } = options
  const draggedRef = useRef(false)
  const latestRef = useRef<Latest>({ press, layout, onClick })
  useLayoutEffect(() => {
    latestRef.current = { press, layout, onClick }
  }, [press, layout, onClick])
  const onPointerCancel = usePressCancel(options, latestRef)

  return useMemo(
    () => ({
      onPointerCancel,
      onPointerDown(control: ContentControl, event: PointerEvent<HTMLElement>) {
        const { layout: shown } = latestRef.current
        draggedRef.current = false
        if (event.button !== 0 || !event.isPrimary || !layer || !shown) return
        holdPointer(event)
        const point = pointIn(editor, layer, event.nativeEvent)
        const { pointerId } = event
        const drag = dragOf(control.target, shown.screen, point)
        setPress({ control, pointerId, drag, hasMoved: false })
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const { press: held, layout: shown } = latestRef.current
        if (!isDragging(held) || held.pointerId !== event.pointerId) return
        if (!layer || !shown) return
        const point = pointIn(editor, layer, event.nativeEvent)
        const moved = movedTo(held, point, shown.scale)
        draggedRef.current = moved.hasMoved
        setPress(moved)
        const before = held.hasMoved ? held.drag : null
        if (moved.hasMoved) follow(editor, moved.drag, before, shown)
      },
      onPointerUp() {
        const { press: held, layout: shown } = latestRef.current
        if (held?.drag && held.hasMoved && shown) drop(editor, held.drag, shown)
        setPress(null)
      },
      onClick(control: ContentControl, event: MouseEvent<HTMLElement>) {
        event.stopPropagation()
        if (draggedRef.current) draggedRef.current = false
        else latestRef.current.onClick(control)
      },
    }),
    [setPress, editor, layer, onPointerCancel],
  )
}
