'use client'

import {
  type CSSProperties,
  type MouseEvent,
  useCallback,
  memo,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import type { Editor } from '@tiptap/core'

import { Selection } from '@tiptap/pm/state'
import { cva } from 'cva'
import { isEqual } from 'es-toolkit'
import { useIntl } from 'react-intl'

import type { RichTextTablesMeta } from '#schema'
import type { BlockField } from '#tiptap/blocks'

import { AddBlockPopover } from '#tiptap/block-picker'
import {
  cellColors,
  type LineRange,
  runTableCommand,
  type TableCommand,
} from '#tiptap/table'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { Menu } from '#ui/menu'
import { SharedTooltip } from '#ui/tooltip'

import type { ContentTarget } from './place-controls.js'

import styles from './content-controls.module.css'
import { contentMarks } from './content-marks.js'
import {
  countOf,
  type ScreenTable,
  selectedLines,
  tableAt,
} from './content-screen.js'
import { ControlButton } from './control-button.js'
import { keyOf, placeControls } from './place-controls.js'
import { type RestingAnchor, restingAnchor } from './resting-anchor.js'
import { cellsMenu, linesMenu } from './table-menu-items.js'
import { TableMenu } from './table-menu.js'
import { type ContentPress, useContentPress } from './use-content-press.js'
import {
  type ContentLayout,
  frameBetween,
  useContentScreen,
} from './use-content-screen.js'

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
  /** Null for the menu of the selected cells. */
  readonly range: LineRange | null
  readonly anchor: RestingAnchor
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

function useHasFocus(editor: Editor) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      editor.on('focus', onChange)
      editor.on('blur', onChange)
      return () => {
        editor.off('focus', onChange)
        editor.off('blur', onChange)
      }
    },
    [editor],
  )
  return useSyncExternalStore(subscribe, () => editor.isFocused)
}

/** Leaves a caret inside the block where it is. */
function selectBlock(editor: Editor, block: number) {
  const { doc, selection, tr } = editor.state
  if (block >= doc.childCount || selection.$to.index(0) === block) return
  const end = doc.resolve(0).posAtIndex(block + 1, 0)
  editor.view.dispatch(tr.setSelection(Selection.near(doc.resolve(end), -1)))
}

const afterSelection = ({ state }: Editor) => state.selection.$from.index(0) + 1

function isTinted(target: ContentTarget, { screen }: ContentLayout) {
  if (target.type === 'cells' || target.type === 'knob') return true
  if (target.type !== 'lines') return false
  const table = tableAt(screen, target.table)
  return !!table && isEqual(selectedLines(table), target.range)
}

interface ControlMenuItemsProps {
  editor: Editor
  menu: OpenMenu
  isOpen: boolean
  table: ScreenTable | undefined
  tables: RichTextTablesMeta | null
}

/** Keeps the items it had while the menu closes. */
const ControlMenuItems = memo(
  function ControlMenuItems({
    editor,
    menu,
    table,
    tables,
  }: ControlMenuItemsProps) {
    const intl = useIntl()
    const { range } = menu
    const items = useMemo(() => {
      if (!table) return []
      const source = { table, colors: cellColors(tables), intl }
      return range ? linesMenu(source, range) : cellsMenu(source)
    }, [table, tables, intl, range])
    const run = useCallback(
      (command: TableCommand) => {
        runTableCommand(editor, command, menu.table)
      },
      [editor, menu.table],
    )
    return <TableMenu items={items} onCommand={run} />
  },
  (_, { isOpen }) => !isOpen,
)

function ControlMenu({
  editor,
  menu,
  isOpen,
  layout,
  tables,
  onOpenChange,
  onClosed,
}: {
  editor: Editor
  menu: OpenMenu
  isOpen: boolean
  layout: ContentLayout
  tables: RichTextTablesMeta | null
  onOpenChange: (open: boolean) => void
  onClosed: () => void
}) {
  const table = tableAt(layout.screen, menu.table)
  const isShown = isOpen && table !== undefined
  const focusText = useFocusText(editor)
  const handleOpenChangeComplete = useCallback(
    (open: boolean) => {
      if (!open) onClosed()
    },
    [onClosed],
  )
  return (
    <Menu.Root
      open={isShown}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}
    >
      <Menu.Portal>
        <Menu.Positioner anchor={menu.anchor} align="start">
          <Menu.Popup finalFocus={focusText}>
            <ControlMenuItems
              editor={editor}
              menu={menu}
              isOpen={isShown}
              table={table}
              tables={tables}
            />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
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
  if (!press) return placed
  const pressed = keyOf(press.target)
  return press.hasMoved
    ? placed.filter(({ target }) => keyOf(target) === pressed)
    : placed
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
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [insertAnchor, setInsertAnchor] = useState<RestingAnchor | null>(null)
  const [isInserting, setIsInserting] = useState(false)
  const [press, setPress] = useState<ContentPress | null>(null)
  const hasFocus = useHasFocus(editor)
  // A frame's editor keeps its selection while the page around has the focus.
  const isActive =
    hasFocus ||
    menu !== null ||
    isInserting ||
    frameBetween(editor, layer) !== null
  const isOpen = isMenuOpen || isInserting
  const { layout, remeasure } = useContentScreen(editor, layer, {
    isClipped,
    isActive,
    isHeld: isOpen || press !== null,
    revision,
  })

  const handleClick = useCallback(
    (target: ContentTarget, control: HTMLElement) => {
      if (!layout || !layer) return
      const anchor = restingAnchor(control, layer)
      if (target.type === 'insert') {
        selectBlock(editor, target.block)
        setInsertAnchor(anchor)
        setIsInserting(true)
        return
      }
      for (const command of clickCommands(target, layout)) {
        runTableCommand(editor, command, target.table)
      }
      if (!editor.isDestroyed) editor.view.focus()
      if (target.type !== 'lines' && target.type !== 'cells') return
      const range = target.type === 'lines' ? target.range : null
      setMenu({ table: target.table, range, anchor })
      setIsMenuOpen(true)
    },
    [editor, layer, layout],
  )
  const handlers = useContentPress({
    press,
    setPress,
    editor,
    layer,
    layout,
    remeasure,
    onClick: handleClick,
  })
  const controls = useControls(layout, press, showsInsert && !singleBlock)
  const closeMenu = useCallback(() => {
    setMenu(null)
    setIsMenuOpen(false)
  }, [])

  // Another anchor once the editor rests places the picker anew.
  const pickerAnchor = useMemo(
    () => (isMoving && insertAnchor ? { ...insertAnchor } : insertAnchor),
    [insertAnchor, isMoving],
  )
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
                  keyOf(press.target) === keyOf(control.target)
                }
                isTouch={layout.metrics.isTouch}
                handlers={handlers}
              />
            ))}
          </SharedTooltip>
          {menu && (
            <ControlMenu
              editor={editor}
              menu={menu}
              isOpen={isMenuOpen}
              layout={layout}
              tables={tables}
              onOpenChange={setIsMenuOpen}
              onClosed={closeMenu}
            />
          )}
        </>
      )}
      {pickerAnchor && (
        <AddBlockPopover
          editor={editor}
          singleBlock={singleBlock}
          features={features}
          assets={assets}
          tables={tables}
          anchor={pickerAnchor}
          open={isInserting}
          isHidden={isMoving}
          onOpenChange={setIsInserting}
          indexOf={afterSelection}
        />
      )}
    </div>
  )
}
