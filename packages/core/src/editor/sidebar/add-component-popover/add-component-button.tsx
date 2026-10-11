'use client'

import { useCallback } from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useEditorStore } from '#editor/editor-store-context.jsx'
import { Button, type ButtonProps } from '#ui/button'

import { messages } from './add-component-popover.lang.js'

/** Opens the add-component popover, inserting relative to the selection. */
export function AddComponentButton(
  props: Pick<ButtonProps, 'variant' | 'size' | 'className'>,
) {
  const intl = useIntl()
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const handleClick = useCallback(() => {
    openAddComponent()
  }, [openAddComponent])

  return (
    <Button {...props} startIcon={<Plus />} onClick={handleClick}>
      {intl.formatMessage(messages.addComponent)}
    </Button>
  )
}
