'use client'

import { type RefObject, memo, useMemo, useRef } from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import { ComponentList } from '#ui/component-list'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'
import { shortcuts } from '#ui/shortcuts'
import { TooltipShortcutHint } from '#ui/tooltip'

import { messages } from './add-component-popover.lang.js'
import styles from './add-component-popover.module.css'
import {
  useAddComponentDrag,
  useAddComponentOpenState,
} from './use-add-component-popover-state.js'
import { useComponentInsertion } from './use-component-insertion.js'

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

/** The add-component popover; other editor UI opens it through the editor store's `openAddComponent`. */
export const AddComponentPopover = memo(function AddComponentPopover<
  TRegistry extends SchemaRegistry,
>({ registry, anchor }: AddComponentPopoverProps<TRegistry>) {
  const intl = useIntl()
  const drag = useAddComponentDrag()
  const state = useAddComponentOpenState(drag.isDraggingRef)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const insertion = useComponentInsertion(registry, state.target, state.close)

  const popupProps = useMemo(
    () => ({
      className: styles['popup'],
      'aria-label': intl.formatMessage(messages.addComponent),
      initialFocus: searchInputRef,
    }),
    [intl],
  )

  const triggerRender = useMemo(
    () => <IconButton aria-label={intl.formatMessage(messages.addComponent)} />,
    [intl],
  )

  const positionerProps = useMemo(
    () =>
      anchor ? { ...BASE_POSITIONER_PROPS, anchor } : BASE_POSITIONER_PROPS,
    [anchor],
  )

  return (
    <Popover
      open={state.open}
      onOpenChange={state.onOpenChange}
      onOpenChangeComplete={state.onOpenChangeComplete}
      renderTrigger={triggerRender}
      triggerContent={<Plus />}
      tooltip={
        <TooltipShortcutHint
          label={intl.formatMessage(messages.addComponent)}
          shortcut={shortcuts.addComponent.keys}
        />
      }
      positionerProps={positionerProps}
      popupProps={popupProps}
    >
      <ComponentList
        registry={insertion.registry}
        onDragStart={drag.onDragStart}
        onDragEnd={drag.onDragEnd}
        onSelectType={insertion.onSelectType}
        isTypeSelectable={insertion.isTypeSelectable}
        searchInputRef={searchInputRef}
        className={styles['list']}
      />
    </Popover>
  )
})
