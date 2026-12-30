'use client'

import { type ReactElement, useCallback, useMemo, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Table } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { RichTextTablesMeta } from '#schema'

import {
  useBubbleMenuPortalProps,
  useBubbleMenuPositionerProps,
} from '#tiptap/bubble-menu/bubble-menu-element-context.jsx'
import { cellColors, runTableCommand, type TableCommand } from '#tiptap/table'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { TooltipIconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { Toolbar } from '#ui/toolbar'

import { messages } from './content-controls.lang.js'
import { measureScreen, selectedTable } from './content-screen.js'
import { tableMenu } from './table-menu-items.js'
import { TableMenu } from './table-menu.js'

const ORIGIN = { x: 0, y: 0 }
const AT_THE_END = { align: 'end' } as const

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

const asMenuTrigger = (button: ReactElement) => (
  <Toolbar.Button render={<Menu.Trigger render={button} />} />
)

export function useIsInTable(editor: Editor | null) {
  return useEditorState({
    editor,
    selector: ({ editor: ed }) =>
      !!ed && !ed.isDestroyed && ed.isActive('table'),
  })
}

/** A toolbar button with everything there is to do with the caret's table. */
export function TableMenuButton({ editor, tables }: TableMenuButtonProps) {
  const label = useIntl().formatMessage(messages.tableOptions)
  const [open, setOpen] = useState(false)
  const focusText = useFocusText(editor)
  const portalProps = useBubbleMenuPortalProps()
  const positionerProps = useBubbleMenuPositionerProps(AT_THE_END)
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <TooltipIconButton
        size="md"
        label={label}
        icon={<Table />}
        wrapTrigger={asMenuTrigger}
      />
      <Menu.Portal {...portalProps}>
        <Menu.Positioner {...positionerProps}>
          <Menu.Popup finalFocus={focusText}>
            <CaretTableMenu editor={editor} tables={tables} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
