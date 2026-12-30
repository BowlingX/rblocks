'use client'

import {
  type CSSProperties,
  memo,
  type MouseEvent,
  useMemo,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { cva } from 'cva'
import { isEqual } from 'es-toolkit'

import type { BlockField } from '#tiptap/blocks'

import { useDialogSubject } from '#ui/dialog'
import { SharedTooltip } from '#ui/tooltip'

import type { ContentControl, ContentTarget } from './place-controls.js'

import { rightOf } from './box.js'
import styles from './content-controls.module.css'
import { movedBy } from './content-drag.js'
import { contentMarks } from './content-marks.js'
import { selectedLines, tableAt } from './content-screen.js'
import { ControlButton } from './control-button.js'
import { ControlMenu, type OpenMenu } from './control-menu.js'
import { type Insertion, InsertionPopover } from './insertion-popover.js'
import { keyOf, placeControls } from './place-controls.js'
import { type ContentPress, useContentPress } from './use-content-press.js'
import {
  type ContentLayout,
  frameBetween,
  useContentScreen,
} from './use-content-screen.js'
import { useControlClick } from './use-control-click.js'
import { useWheelThrough } from './use-wheel-through.js'

export interface ContentControlsProps extends BlockField {
  editor: Editor
  /** Shows a + beside a block that adds one after it, where the field takes more than one */
  showsInsert?: boolean
  /** Keeps the controls inside the parent, which scrolls or clips them */
  isClipped?: boolean
  /** Places the controls anew when it changes, e.g. with the zoom of a canvas */
  revision?: unknown
  /** Hides the open block picker while the editor moves, e.g. with a canvas */
  isMoving?: boolean
}

const stopPropagation = (event: MouseEvent) => event.stopPropagation()

function isTinted(target: ContentTarget, { screen }: ContentLayout) {
  if (target.type === 'cells' || target.type === 'knob') return true
  if (target.type !== 'lines') return false
  const table = tableAt(screen, target.table)
  return !!table && isEqual(selectedLines(table), target.range)
}

/** A column dragged out of view keeps its boundary, which hears the rest of the press. */
function pressedControl(
  { control, drag }: ContentPress,
  { bounds }: ContentLayout,
): ContentControl {
  if (drag?.type !== 'resize') return control
  const { rect } = control
  const x = rect.x + movedBy(drag).x
  const end = bounds ? rightOf(bounds) - rect.width : Infinity
  return { ...control, rect: { ...rect, x: Math.min(x, end) } }
}

/** A frame's editor keeps its selection while the page around has the focus. */
function useIsActive(editor: Editor, layer: HTMLElement | null) {
  const hasFocus = useEditorState({
    editor,
    selector: ({ editor: ed }) => ed.isFocused,
  })
  return hasFocus || frameBetween(editor, layer) !== null
}

function useControls(
  layout: ContentLayout | null,
  press: ContentPress | null,
  showsInsert: boolean,
) {
  const placed = useMemo(
    () =>
      layout ? placeControls(layout.screen, { ...layout, showsInsert }) : [],
    [layout, showsInsert],
  )
  if (!press || !layout) return placed
  const pressed = keyOf(press.control.target)
  const shown = placed.find(({ target }) => keyOf(target) === pressed)
  if (press.hasMoved) return [shown ?? pressedControl(press, layout)]
  return shown ? placed : [...placed, press.control]
}

const mark = cva({
  base: styles['mark'],
  variants: {
    kind: {
      selection: styles['selection'],
      landing: styles['landing'],
      lifted: styles['lifted'],
      added: styles['added'],
      removed: styles['removed'],
    },
  },
})

const Marks = memo(function Marks({
  layout,
  press,
}: {
  layout: ContentLayout
  press: ContentPress | null
}) {
  const { marks, badge } = useMemo(
    () => contentMarks(layout, press),
    [layout, press],
  )
  return (
    <div aria-hidden="true">
      {marks.map(({ kind, key, style }) => (
        <div key={key} className={mark({ kind })} style={style} />
      ))}
      {badge && (
        <div className={styles['badge']} style={badge.style}>
          {badge.text}
        </div>
      )}
    </div>
  )
})

function isRightToLeft(target: ContentTarget, { screen }: ContentLayout) {
  return 'table' in target && tableAt(screen, target.table)?.forward === -1
}

interface ControlButtonsProps {
  controls: readonly ContentControl[]
  layout: ContentLayout
  press: ContentPress | null
  isQuiet: boolean
  handlers: ReturnType<typeof useContentPress>
}

function ControlButtons({
  controls,
  layout,
  press,
  isQuiet,
  handlers,
}: ControlButtonsProps) {
  const pressed = press && keyOf(press.control.target)
  return (
    <SharedTooltip disabled={isQuiet}>
      {controls.toReversed().map((control) => (
        <ControlButton
          key={keyOf(control.target)}
          control={control}
          isTinted={isTinted(control.target, layout)}
          isPressed={pressed === keyOf(control.target)}
          isTouch={layout.metrics.isTouch}
          isRightToLeft={isRightToLeft(control.target, layout)}
          handlers={handlers}
        />
      ))}
    </SharedTooltip>
  )
}

/**
 * The handles, bars and menus on the tables of an editor. Rendered into what
 * scrolls or moves the editor along, at the top left of its padding box.
 */
export function ContentControls({
  editor,
  showsInsert = false,
  isClipped = false,
  revision,
  isMoving = false,
  ...field
}: ContentControlsProps) {
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const menu = useDialogSubject<OpenMenu>()
  const insertion = useDialogSubject<Insertion>()
  const [press, setPress] = useState<ContentPress | null>(null)
  const isOpen = menu.open || insertion.open
  const hasInsert = showsInsert && !field.singleBlock
  const layout = useContentScreen(editor, layer, {
    showsInsert: hasInsert,
    isClipped,
    isActive: useIsActive(editor, layer) || menu.subject !== null || isOpen,
    isHeld: isOpen || press !== null,
    revision,
  })
  useWheelThrough(editor, layer, layout)

  const onClick = useControlClick({
    editor,
    layout,
    tables: field.tables,
    showMenu: menu.show,
    showInsertion: insertion.show,
  })
  const pressOptions = { press, setPress, editor, layer, layout, onClick }
  const handlers = useContentPress(pressOptions)
  const controls = useControls(layout, press, hasInsert)
  const style = useMemo(
    () => ({ '--content-scale': layout?.scale ?? 1 }) as CSSProperties,
    [layout?.scale],
  )
  return (
    <div
      ref={setLayer}
      className={styles['layer']}
      style={style}
      data-content-controls
      role="presentation"
      onClick={stopPropagation}
    >
      {layout && (
        <>
          <Marks layout={layout} press={press} />
          <ControlButtons
            controls={controls}
            layout={layout}
            press={press}
            isQuiet={press !== null || isOpen}
            handlers={handlers}
          />
          {menu.subject && (
            <ControlMenu
              editor={editor}
              screen={layout.screen}
              subject={menu.subject}
              menu={menu}
            />
          )}
        </>
      )}
      {insertion.subject && (
        <InsertionPopover
          editor={editor}
          subject={insertion.subject}
          insertion={insertion}
          isHidden={isMoving}
          {...field}
        />
      )}
    </div>
  )
}
