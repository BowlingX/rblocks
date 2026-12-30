'use client'

import { useCallback, useMemo, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Table } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { RichTextTablesMeta } from '#schema'

import { cellColors, runTableCommand, type TableCommand } from '#tiptap/table'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { IconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { Toolbar } from '#ui/toolbar'
import { WithTooltip } from '#ui/tooltip'

import { messages } from './content-controls.lang.js'
import { measureScreen, selectedTable } from './content-screen.js'
import { tableMenu } from './table-menu-items.js'
import { TableMenu } from './table-menu.js'

const ORIGIN = { x: 0, y: 0 }

interface TableMenuButtonProps {
  editor: Editor
  tables: RichTextTablesMeta | null | undefined
}

function CaretTableMenu({ editor, tables }: TableMenuButtonProps) {
  const intl = useIntl()
  const table = useEditorState({
    editor,
    selector: ({ editor: ed }) =>
      selectedTable(measureScreen(ed, ORIGIN)) ?? null,
  })
  const items = useMemo(
    () =>
      table && tableMenu({ table, colors: cellColors(tables ?? null), intl }),
    [table, tables, intl],
  )
  const run = useCallback(
    (command: TableCommand) => {
      runTableCommand(editor, command)
    },
    [editor],
  )
  return items && <TableMenu items={items} onCommand={run} />
}

/** A toolbar button with everything there is to do with the caret's table; none outside of tables. */
export function TableMenuButton({ editor, tables }: TableMenuButtonProps) {
  const label = useIntl().formatMessage(messages.tableOptions)
  const [open, setOpen] = useState(false)
  const isInTable = useEditorState({
    editor,
    selector: ({ editor: ed }) => !ed.isDestroyed && ed.isActive('table'),
  })
  const focusText = useFocusText(editor)
  if (!isInTable) return null
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <WithTooltip
        label={label}
        render={
          <Toolbar.Button
            render={
              <Menu.Trigger
                render={
                  <IconButton size="md" aria-label={label}>
                    <Table />
                  </IconButton>
                }
              />
            }
          />
        }
      />
      <Menu.Portal>
        <Menu.Positioner align="end">
          <Menu.Popup finalFocus={focusText}>
            <CaretTableMenu editor={editor} tables={tables} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
