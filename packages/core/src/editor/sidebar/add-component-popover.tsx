'use client'

import { Popover as BasePopover } from '@base-ui/react/popover'
import { Plus } from 'lucide-react'
import { memo, useCallback, useRef, useState } from 'react'
import type { ComponentRegistry, SchemaRegistry } from '#cms'
import { IconButton } from '#ui/icon-button'
import { ComponentList } from '#ui/component-list'
import { usePortalContainer } from '#ui/theme'
import styles from './add-component-popover.module.css'

interface AddComponentPopoverProps {
  registry: ComponentRegistry<SchemaRegistry>
}

export const AddComponentPopover = memo(function AddComponentPopover({
  registry,
}: AddComponentPopoverProps) {
  const [open, setOpen] = useState(false)
  const isDraggingRef = useRef(false)
  const portalContainer = usePortalContainer()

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
    <BasePopover.Root open={open} onOpenChange={handleOpenChange}>
      <BasePopover.Trigger render={<IconButton aria-label="Add component" />}>
        <Plus />
      </BasePopover.Trigger>
      <BasePopover.Portal container={portalContainer}>
        <BasePopover.Positioner
          side="right"
          sideOffset={10}
          className={styles.positioner}
        >
          <BasePopover.Popup className={styles.popup}>
            <ComponentList
              registry={registry}
              onDragStart={handleDragStart}
              className={styles.list}
            />
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
})
