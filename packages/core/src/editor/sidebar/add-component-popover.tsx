'use client'

import { memo, useCallback, useRef, useState } from 'react'

import { Plus } from 'lucide-react'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { ComponentList } from '#ui/component-list'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'

import styles from './add-component-popover.module.css'

const positionerProps = {
  side: 'right',
  align: 'start',
  sideOffset: 20,
  arrowPadding: 16,
} as const

interface AddComponentPopoverProps<TRegistry extends SchemaRegistry> {
  registry: ComponentRegistry<TRegistry>
}

export const AddComponentPopover = memo(function AddComponentPopover<
  TRegistry extends SchemaRegistry,
>({ registry }: AddComponentPopoverProps<TRegistry>) {
  const [open, setOpen] = useState(false)
  const isDraggingRef = useRef(false)

  const handleDragStart = useCallback(() => {
    isDraggingRef.current = true
    requestAnimationFrame(() => {
      setOpen(false)
      isDraggingRef.current = false
    })
  }, [])

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen && isDraggingRef.current) return
    setOpen(nextOpen)
  }, [])

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      renderTrigger={<IconButton aria-label="Add component" />}
      triggerContent={<Plus />}
      positionerProps={positionerProps}
      popupClassName={styles['popup']}
      aria-label="Add component"
    >
      <ComponentList
        registry={registry}
        onDragStart={handleDragStart}
        className={styles['list']}
      />
    </Popover>
  )
})
