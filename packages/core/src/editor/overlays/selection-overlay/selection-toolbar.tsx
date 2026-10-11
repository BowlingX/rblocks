'use client'

import { memo, useMemo } from 'react'

import { CornerLeftUp, Ellipsis, GripVertical, Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { NodeOverlayAction } from '#editor/canvas-controls/types.js'

import { Button } from '#ui/button'
import { IconButton, TooltipIconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'
import { Toolbar } from '#ui/toolbar'
import { Tooltip } from '#ui/tooltip'

import { partitionActions } from './knob-geometry.js'
import { messages } from './selection-overlay.lang.js'
import styles from './selection-overlay.module.css'

const ActionButton = memo(function ActionButton({
  action,
}: {
  action: NodeOverlayAction
}) {
  const triggerProps = useMemo(
    () => ({
      render: (
        <IconButton
          aria-label={action.label}
          disabled={action.disabled}
          onClick={action.run}
        />
      ),
    }),
    [action],
  )
  if (!action.icon) {
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled={action.disabled}
        onClick={action.run}
      >
        {action.label}
      </Button>
    )
  }
  return (
    <Tooltip trigger={action.icon} triggerProps={triggerProps}>
      {action.label}
    </Tooltip>
  )
})

export interface SelectionToolbarProps {
  actions: NodeOverlayAction[]
  onSelectParent?: () => void
  /** Adds a component after the node; omitted when nothing fits there */
  onAddAfter?: () => void
  nodeLabel?: string
}

const PARENT_ICON = <CornerLeftUp />
const ADD_ICON = <Plus />

export const SelectionToolbar = memo(function SelectionToolbar({
  actions,
  onSelectParent,
  onAddAfter,
  nodeLabel,
}: SelectionToolbarProps) {
  const intl = useIntl()
  const { visible, overflow } = useMemo(
    () => partitionActions(actions),
    [actions],
  )
  const parentLabel = intl.formatMessage(messages.selectParentNode)
  const dragLabel = nodeLabel
    ? intl.formatMessage(messages.dragNodeNamed, { name: nodeLabel })
    : intl.formatMessage(messages.dragNode)

  const dragTriggerProps = useMemo(
    () => ({
      render: (
        <button
          type="button"
          draggable
          data-toolbar-drag-handle="true"
          className={styles['dragHandle']}
          aria-label={dragLabel}
        />
      ),
    }),
    [dragLabel],
  )

  const hasActions = actions.length > 0

  return (
    <Toolbar.Root size="sm">
      {onSelectParent && (
        <TooltipIconButton
          label={parentLabel}
          icon={PARENT_ICON}
          shortcut={shortcuts.selectParent.keys}
          onClick={onSelectParent}
        />
      )}
      {onSelectParent && hasActions && <Toolbar.Separator />}
      {visible.map((action) => (
        <ActionButton key={action.id} action={action} />
      ))}
      {overflow.length > 0 && (
        <Menu.Root>
          <Menu.IconTrigger label={intl.formatMessage(messages.moreActions)}>
            <Ellipsis />
          </Menu.IconTrigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                {overflow.map((action) => (
                  <Menu.Item
                    key={action.id}
                    disabled={action.disabled}
                    onClick={action.run}
                  >
                    {action.label}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
      {hasActions && <Toolbar.Separator />}
      {onAddAfter && (
        <TooltipIconButton
          label={intl.formatMessage(messages.addComponentAfter)}
          icon={ADD_ICON}
          onClick={onAddAfter}
        />
      )}
      <Tooltip trigger={<GripVertical />} triggerProps={dragTriggerProps}>
        {dragLabel}
      </Tooltip>
    </Toolbar.Root>
  )
})
