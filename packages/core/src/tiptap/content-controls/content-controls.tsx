'use client'

import {
  type CSSProperties,
  memo,
  type MouseEvent,
  type Ref,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'

import { Selection } from '@tiptap/pm/state'
import { useEditorState } from '@tiptap/react'
import { cva } from 'cva'
import { isEqual } from 'es-toolkit'
import { useIntl } from 'react-intl'

import { AddBlockPopover } from '#tiptap/block-picker'
import { type BlockField, blockIndex } from '#tiptap/blocks'
import {
  cellColors,
  runTableCommand,
  type TableCommand,
  type TableSize,
} from '#tiptap/table'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { useDialogSubject } from '#ui/dialog'
import { Menu } from '#ui/menu'
import { SharedTooltip } from '#ui/tooltip'

import type { ContentControl, ContentTarget } from './place-controls.js'

import { type Box, rightOf } from './box.js'
import styles from './content-controls.module.css'
import { movedBy } from './content-drag.js'
import { boxStyle, contentMarks } from './content-marks.js'
import {
  countOf,
  type ScreenTable,
  selectedLines,
  sizeOf,
  tableAt,
  tableOfSize,
} from './content-screen.js'
import { ControlButton } from './control-button.js'
import { keyOf, placeControls } from './place-controls.js'
import {
  cellsMenu,
  linesMenu,
  type TableMenuItem,
  type TableMenuSource,
} from './table-menu-items.js'
import { TableMenu } from './table-menu.js'
import { type ContentPress, useContentPress } from './use-content-press.js'
import {
  type ContentLayout,
  frameBetween,
  useContentScreen,
} from './use-content-screen.js'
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

interface OpenMenu {
  readonly table: number
  /** The table's, which the lines in `items` belong to. */
  readonly size: TableSize
  readonly items: readonly TableMenuItem[]
  /** The control's as it was clicked. */
  readonly rect: Box
}

interface Insertion {
  readonly block: number
  /** The + as it was clicked. */
  readonly rect: Box
}

const stopPropagation = (event: MouseEvent) => event.stopPropagation()

const insertRow = (table: ScreenTable): TableCommand => ({
  type: 'insertLine',
  axis: 'row',
  at: countOf(table, 'row'),
})

const insertColumn = (table: ScreenTable): TableCommand => ({
  type: 'insertLine',
  axis: 'column',
  at: countOf(table, 'column'),
})

const GROWTH_COMMANDS = {
  rows: [insertRow],
  columns: [insertColumn],
  both: [insertRow, insertColumn],
}

/** What a click does besides opening a menu. */
function clickCommands(
  target: ContentTarget,
  { screen }: ContentLayout,
): TableCommand[] {
  switch (target.type) {
    case 'lines':
      return [{ type: 'selectLines', ...target.range }]
    case 'border': {
      const { column } = target
      return [{ type: 'selectLines', axis: 'column', from: column, to: column }]
    }
    case 'grow': {
      const table = tableAt(screen, target.table)
      if (!table) return []
      return GROWTH_COMMANDS[target.growth].map((command) => command(table))
    }
    default:
      return []
  }
}

/** Leaves a caret inside the block where it is. */
function selectBlock(editor: Editor, block: number) {
  const { doc, selection, tr } = editor.state
  const index = blockIndex(editor, block)
  if (index === undefined || selection.$from.index(0) === index) return
  const end = doc.resolve(0).posAtIndex(index + 1, 0)
  editor.view.dispatch(tr.setSelection(Selection.near(doc.resolve(end), -1)))
}

/** Undefined for a block someone else removed. */
function indexAfter(editor: Editor, block: number) {
  const index = blockIndex(editor, block)
  return index === undefined ? undefined : index + 1
}

function isTinted(target: ContentTarget, { screen }: ContentLayout) {
  if (target.type === 'cells' || target.type === 'knob') return true
  if (target.type !== 'lines') return false
  const table = tableAt(screen, target.table)
  return !!table && isEqual(selectedLines(table), target.range)
}

function menuItems(target: ContentTarget, source: TableMenuSource) {
  if (target.type === 'lines') return linesMenu(source, target.range)
  return target.type === 'cells' ? cellsMenu(source) : null
}

/** Marks where a clicked control was, for its popup to stay at as the controls move on. */
function Spot({ rect, ref }: { rect: Box; ref: Ref<HTMLDivElement> }) {
  const style = useMemo(() => boxStyle(rect), [rect])
  return <div ref={ref} aria-hidden className={styles['mark']} style={style} />
}

interface ControlMenuProps {
  editor: Editor
  menu: OpenMenu
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
}

function ControlMenu({
  editor,
  menu: { table, items, rect },
  isOpen,
  onOpenChange,
  onClosed,
}: ControlMenuProps) {
  const spotRef = useRef<HTMLDivElement>(null)
  const focusText = useFocusText(editor)
  const run = useCallback(
    (command: TableCommand) => {
      runTableCommand(editor, command, table)
    },
    [editor, table],
  )
  const handleOpenChangeComplete = useCallback(
    (open: boolean) => {
      if (!open) onClosed()
    },
    [onClosed],
  )
  return (
    <>
      <Spot ref={spotRef} rect={rect} />
      <Menu.Root
        open={isOpen}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={handleOpenChangeComplete}
      >
        <Menu.Portal>
          <Menu.Positioner anchor={spotRef} align="start">
            <Menu.Popup finalFocus={focusText}>
              <TableMenu items={items} onCommand={run} />
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </>
  )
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
  singleBlock,
  features,
  assets,
  tables = null,
}: ContentControlsProps) {
  const intl = useIntl()
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const menu = useDialogSubject<OpenMenu>()
  const [insertion, setInsertion] = useState<Insertion | null>(null)
  const insertSpotRef = useRef<HTMLDivElement>(null)
  const [isInserting, setIsInserting] = useState(false)
  const [press, setPress] = useState<ContentPress | null>(null)
  const hasFocus = useEditorState({
    editor,
    selector: ({ editor: ed }) => ed.isFocused,
  })
  // A frame's editor keeps its selection while the page around has the focus.
  const isActive =
    hasFocus ||
    menu.subject !== null ||
    isInserting ||
    frameBetween(editor, layer) !== null
  const isOpen = menu.open || isInserting
  const hasInsert = showsInsert && !singleBlock
  const layout = useContentScreen(editor, layer, {
    showsInsert: hasInsert,
    isClipped,
    isActive,
    isHeld: isOpen || press !== null,
    revision,
  })

  useWheelThrough(editor, layer, layout)

  const { show: showMenu } = menu
  const handleClick = useCallback(
    ({ target, rect }: ContentControl) => {
      if (!layout) return
      if (target.type === 'insert') {
        selectBlock(editor, target.block)
        setInsertion({ block: target.block, rect })
        setIsInserting(true)
        return
      }
      for (const command of clickCommands(target, layout)) {
        runTableCommand(editor, command, target.table)
      }
      if (!editor.isDestroyed) editor.view.focus()
      const table = tableAt(layout.screen, target.table)
      const items =
        table && menuItems(target, { table, colors: cellColors(tables), intl })
      if (!table || !items) return
      showMenu({ table: table.id, size: sizeOf(table), items, rect })
    },
    [editor, layout, tables, intl, showMenu],
  )
  const handlers = useContentPress({
    press,
    setPress,
    editor,
    layer,
    layout,
    onClick: handleClick,
  })
  const controls = useControls(layout, press, hasInsert)
  const insertedAt = useCallback(
    (ed: Editor) => insertion && indexAfter(ed, insertion.block),
    [insertion],
  )
  // It also closes with its table and as someone else adds or removes lines, which the menu does not report.
  const { close, onOpenChangeComplete } = menu
  const handleMenuClosed = useCallback(() => {
    close()
    onOpenChangeComplete(false)
  }, [close, onOpenChangeComplete])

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
          <SharedTooltip disabled={press !== null || isOpen}>
            {controls.toReversed().map((control) => (
              <ControlButton
                key={keyOf(control.target)}
                control={control}
                isTinted={isTinted(control.target, layout)}
                isPressed={
                  press !== null &&
                  keyOf(press.control.target) === keyOf(control.target)
                }
                isTouch={layout.metrics.isTouch}
                handlers={handlers}
              />
            ))}
          </SharedTooltip>
          {menu.subject && (
            <ControlMenu
              editor={editor}
              menu={menu.subject}
              isOpen={
                menu.open &&
                !!tableOfSize(
                  layout.screen,
                  menu.subject.table,
                  menu.subject.size,
                )
              }
              onOpenChange={menu.onOpenChange}
              onClosed={handleMenuClosed}
            />
          )}
        </>
      )}
      {insertion && (
        <>
          <Spot ref={insertSpotRef} rect={insertion.rect} />
          <AddBlockPopover
            editor={editor}
            singleBlock={singleBlock}
            features={features}
            assets={assets}
            tables={tables}
            anchor={insertSpotRef}
            open={isInserting}
            isHidden={isMoving}
            onOpenChange={setIsInserting}
            indexOf={insertedAt}
          />
        </>
      )}
    </div>
  )
}
