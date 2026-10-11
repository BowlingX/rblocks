'use client'

import { memo, useCallback } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import type { PageDocument, SchemaRegistry } from '#cms'

import { Menu } from '#ui/menu'

import type { InsertTarget } from '../store.js'

import { useEditorStore } from '../editor-store-context.js'
import { typesInsertableAt } from '../insert/insert-placement.js'
import { useReachableComponentTypes } from '../sidebar/add-component-popover/use-reachable-component-types.js'
import { messages } from './node-insert-submenu.lang.js'

type Doc = PageDocument<SchemaRegistry>

interface InsertChoice {
  key: string
  label: string
  target: InsertTarget
}

function insertChoices(doc: Doc, nodeId: string, intl: IntlShape) {
  const type = doc.getNodeType(nodeId)
  const slots = Object.entries((type && doc.registry[type]?.slots) ?? {})
  const choices: InsertChoice[] = [
    {
      key: 'before',
      label: intl.formatMessage(messages.before),
      target: { nodeId, position: 'before' },
    },
    {
      key: 'after',
      label: intl.formatMessage(messages.after),
      target: { nodeId, position: 'after' },
    },
  ]
  for (const [slotName, slot] of slots) {
    choices.push({
      key: `inside:${slotName}`,
      label:
        slots.length === 1
          ? intl.formatMessage(messages.inside)
          : intl.formatMessage(messages.insideSlot, {
              slot: slot.label ?? slotName,
            }),
      target: { nodeId, position: 'inside', slotName },
    })
  }
  return choices
}

interface InsertChoiceItemProps {
  choice: InsertChoice
  disabled: boolean
  onAction?: () => void
}

const InsertChoiceItem = memo(function InsertChoiceItem({
  choice,
  disabled,
  onAction,
}: InsertChoiceItemProps) {
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const handleClick = useCallback(() => {
    openAddComponent(choice.target)
    onAction?.()
  }, [openAddComponent, choice.target, onAction])

  return (
    <Menu.Item disabled={disabled} onClick={handleClick}>
      {choice.label}
    </Menu.Item>
  )
})

interface NodeInsertSubmenuProps {
  doc: Doc
  nodeId: string
  onAction?: () => void
}

/** Insert ▸ Before / After / Inside each slot; each opens the add-component popover for that position. */
export function NodeInsertSubmenu({
  doc,
  nodeId,
  onAction,
}: NodeInsertSubmenuProps) {
  const intl = useIntl()
  const reachable = useReachableComponentTypes()
  const choices = insertChoices(doc, nodeId, intl)
  const available = new Set(
    choices
      .filter(
        (choice) => typesInsertableAt(doc, choice.target, reachable).length > 0,
      )
      .map((choice) => choice.key),
  )

  return (
    <Menu.SubmenuRoot>
      <Menu.SubmenuTrigger disabled={available.size === 0}>
        {intl.formatMessage(messages.insert)}
      </Menu.SubmenuTrigger>
      <Menu.Portal>
        <Menu.Positioner side="right" sideOffset={4} alignOffset={-4}>
          <Menu.Popup>
            {choices.map((choice) => (
              <InsertChoiceItem
                key={choice.key}
                choice={choice}
                disabled={!available.has(choice.key)}
                onAction={onAction}
              />
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.SubmenuRoot>
  )
}
