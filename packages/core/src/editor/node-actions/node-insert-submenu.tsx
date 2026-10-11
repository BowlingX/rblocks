'use client'

import { type IntlShape, useIntl } from 'react-intl'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useCanInsertAt } from '#editor/insert/use-can-insert-at.js'
import { slotsOf } from '#editor/node-keys/node-relations.js'
import { Menu } from '#ui/menu'

import type { InsertTarget } from '../store.js'

import { useEditorStore } from '../editor-store-context.js'
import { messages } from './node-insert-submenu.lang.js'

type Doc = PageDocument<SchemaRegistry>

interface InsertChoice {
  key: string
  label: string
  target: InsertTarget
  disabled: boolean
}

function insertChoices(
  doc: Doc,
  nodeId: string,
  intl: IntlShape,
  canInsertAt: (target: InsertTarget) => boolean,
) {
  const siblingDisabled = !canInsertAt({ nodeId, position: 'after' })
  const choices: InsertChoice[] = [
    {
      key: 'before',
      label: intl.formatMessage(messages.before),
      target: { nodeId, position: 'before' },
      disabled: siblingDisabled,
    },
    {
      key: 'after',
      label: intl.formatMessage(messages.after),
      target: { nodeId, position: 'after' },
      disabled: siblingDisabled,
    },
  ]
  const slots = Object.entries(slotsOf(doc.registry, doc.getNodeType(nodeId)))
  for (const [slotName, slot] of slots) {
    const target: InsertTarget = { nodeId, position: 'inside', slotName }
    choices.push({
      key: `inside:${slotName}`,
      label:
        slots.length === 1
          ? intl.formatMessage(messages.inside)
          : intl.formatMessage(messages.insideSlot, {
              slot: slot.label ?? slotName,
            }),
      target,
      disabled: !canInsertAt(target),
    })
  }
  return choices
}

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
  const canInsertAt = useCanInsertAt(doc)
  const openAddComponent = useEditorStore((s) => s.openAddComponent)
  const choices = insertChoices(doc, nodeId, intl, canInsertAt)
  const openAt = (target: InsertTarget) => () => {
    openAddComponent(target)
    onAction?.()
  }

  return (
    <Menu.Submenu
      label={intl.formatMessage(messages.insert)}
      disabled={choices.every((choice) => choice.disabled)}
    >
      {choices.map((choice) => (
        <Menu.Item
          key={choice.key}
          disabled={choice.disabled}
          onClick={openAt(choice.target)}
        >
          {choice.label}
        </Menu.Item>
      ))}
    </Menu.Submenu>
  )
}
