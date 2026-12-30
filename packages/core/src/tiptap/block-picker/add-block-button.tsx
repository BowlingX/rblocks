'use client'

import { useMemo, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { BlockField } from '#tiptap/blocks'

import { IconButton } from '#ui/icon-button'
import { Toolbar } from '#ui/toolbar'

import { AddBlockPopover } from './add-block-popover.js'
import { messages } from './block-picker.lang.js'

interface AddBlockButtonProps extends BlockField {
  editor: Editor
}

/** A toolbar button that adds a block after the selection's. */
export function AddBlockButton(props: AddBlockButtonProps) {
  const label = useIntl().formatMessage(messages.addBlock)
  const [open, setOpen] = useState(false)
  const trigger = useMemo(
    () => (
      <Toolbar.Button
        render={
          <IconButton size="md" aria-label={label}>
            <Plus />
          </IconButton>
        }
      />
    ),
    [label],
  )
  return (
    <AddBlockPopover
      {...props}
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
    />
  )
}
