'use client'

import {
  type RefObject,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { ComponentList } from '#ui/component-list'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'

import { useEditorStore } from '../../editor-store-context.js'
import { messages } from './add-component-popover.lang.js'
import styles from './add-component-popover.module.css'
import { useReachableComponentTypes } from './use-reachable-component-types.js'

const BASE_POSITIONER_PROPS = {
  side: 'right',
  align: 'start',
  sideOffset: 20,
  arrowPadding: 16,
} as const

interface AddComponentPopoverProps<TRegistry extends SchemaRegistry> {
  registry: ComponentRegistry<TRegistry>
  /** Shared positioner anchor — align with sibling popovers. */
  anchor?: RefObject<HTMLElement | null>
}

export const AddComponentPopover = memo(function AddComponentPopover<
  TRegistry extends SchemaRegistry,
>({ registry, anchor }: AddComponentPopoverProps<TRegistry>) {
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const isDraggingRef = useRef(false)
  const setDraggedComponentType = useEditorStore(
    (s) => s.setDraggedComponentType,
  )
  const visibleTypes = useReachableComponentTypes()
  const visibleRegistry = useMemo(() => {
    if (!visibleTypes) return registry
    const entries = Object.entries(registry).filter(([type]) =>
      visibleTypes.has(type),
    )
    return entries.length === Object.keys(registry).length
      ? registry
      : (Object.fromEntries(entries) as typeof registry)
  }, [registry, visibleTypes])

  const popupProps = useMemo(
    () => ({
      className: styles['popup'],
      'aria-label': intl.formatMessage(messages.addComponent),
    }),
    [intl],
  )

  const triggerRender = useMemo(
    () => <IconButton aria-label={intl.formatMessage(messages.addComponent)} />,
    [intl],
  )

  const handleDragStart = useCallback(
    (type: string) => {
      setDraggedComponentType(type)
      isDraggingRef.current = true
      requestAnimationFrame(() => {
        setOpen(false)
        isDraggingRef.current = false
      })
    },
    [setDraggedComponentType],
  )

  const handleDragEnd = useCallback(() => {
    setDraggedComponentType(null)
  }, [setDraggedComponentType])

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen && isDraggingRef.current) return
    setOpen(nextOpen)
  }, [])

  const positionerProps = useMemo(
    () =>
      anchor ? { ...BASE_POSITIONER_PROPS, anchor } : BASE_POSITIONER_PROPS,
    [anchor],
  )

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      renderTrigger={triggerRender}
      triggerContent={<Plus />}
      tooltip={intl.formatMessage(messages.addComponent)}
      positionerProps={positionerProps}
      popupProps={popupProps}
    >
      <ComponentList
        registry={visibleRegistry}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        className={styles['list']}
      />
    </Popover>
  )
})
