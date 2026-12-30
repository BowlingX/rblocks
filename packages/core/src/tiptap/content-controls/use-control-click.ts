'use client'

import { useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { Selection } from '@tiptap/pm/state'
import { useIntl } from 'react-intl'

import type { RichTextTablesMeta } from '#schema'

import { blockIndex } from '#tiptap/blocks'
import { cellColors, runTableCommand, type TableCommand } from '#tiptap/table'

import type { OpenMenu } from './control-menu.js'
import type { Insertion } from './insertion-popover.js'
import type { ContentControl, ContentTarget } from './place-controls.js'
import type { ContentLayout } from './use-content-screen.js'

import { countOf, type ScreenTable, sizeOf, tableAt } from './content-screen.js'
import {
  cellsMenu,
  linesMenu,
  type TableMenuSource,
} from './table-menu-items.js'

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

function menuItems(target: ContentTarget, source: TableMenuSource) {
  if (target.type === 'lines') return linesMenu(source, target.range)
  return target.type === 'cells' ? cellsMenu(source) : null
}

interface ControlClickOptions {
  editor: Editor
  layout: ContentLayout | null
  tables: RichTextTablesMeta | null | undefined
  showMenu: (menu: OpenMenu) => void
  showInsertion: (insertion: Insertion) => void
}

/** Runs what a control does and opens what it has. */
export function useControlClick({
  editor,
  layout,
  tables,
  showMenu,
  showInsertion,
}: ControlClickOptions) {
  const intl = useIntl()
  return useCallback(
    ({ target, rect }: ContentControl) => {
      if (!layout) return
      if (target.type === 'insert') {
        selectBlock(editor, target.block)
        showInsertion({ block: target.block, rect })
        return
      }
      for (const command of clickCommands(target, layout)) {
        runTableCommand(editor, command, target.table)
      }
      if (!editor.isDestroyed) editor.view.focus()
      const table = tableAt(layout.screen, target.table)
      const colors = cellColors(tables ?? null)
      const items = table && menuItems(target, { table, colors, intl })
      if (!table || !items) return
      showMenu({ table: table.id, size: sizeOf(table), items, rect })
    },
    [editor, layout, tables, intl, showMenu, showInsertion],
  )
}
