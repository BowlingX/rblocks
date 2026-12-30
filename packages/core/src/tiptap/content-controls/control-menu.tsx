'use client'

import { useCallback, useRef } from 'react'

import type { Editor } from '@tiptap/core'

import type { DialogSubject } from '#ui/dialog'

import {
  runTableCommand,
  type TableCommand,
  type TableSize,
} from '#tiptap/table'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { Menu } from '#ui/menu'

import type { Box } from './box.js'
import type { TableMenuItem } from './table-menu-items.js'

import { type ContentScreen, tableOfSize } from './content-screen.js'
import { Spot } from './spot.js'
import { TableMenu } from './table-menu.js'

export interface OpenMenu {
  readonly table: number
  /** The table's, which the lines in `items` belong to. */
  readonly size: TableSize
  readonly items: readonly TableMenuItem[]
  /** The control's as it was clicked. */
  readonly rect: Box
}

interface ControlMenuProps {
  editor: Editor
  screen: ContentScreen
  subject: OpenMenu
  menu: DialogSubject<OpenMenu>
}

/** The menu of a clicked control. It also closes with its table and as someone else adds or removes lines. */
export function ControlMenu({
  editor,
  screen,
  subject: { table, size, items, rect },
  menu: { open, close, onOpenChange, onOpenChangeComplete },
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
    (isShown: boolean) => {
      if (isShown) return
      close()
      onOpenChangeComplete(false)
    },
    [close, onOpenChangeComplete],
  )
  return (
    <>
      <Spot ref={spotRef} rect={rect} />
      <Menu.Root
        open={open && !!tableOfSize(screen, table, size)}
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
