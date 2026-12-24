'use client'

import { useCallback } from 'react'

import type { IntlShape } from 'react-intl'

import { createCustomField, field } from '#schema'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

import { messages } from './create-document.lang.js'
import { useDocumentStarts } from './document-start-context.js'
import { START_GROUP_IDS, type StartNode } from './start-source.js'

const getStartIcon = (node: StartNode) => node.icon
const isStart = (node: StartNode) => node.start !== null

function DocumentStartControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
}: CustomControlProps<string>) {
  const { source, getNodeLabel, searchable } = useDocumentStarts()
  const handleValueChange = useCallback(
    (next: string | null) => onChange(next ?? ''),
    [onChange],
  )
  return (
    <TreeSelect
      id={id}
      dataSource={source}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getStartIcon}
      isNodeSelectable={isStart}
      defaultExpandedIds={START_GROUP_IDS}
      showSearch={searchable}
      value={value || null}
      onValueChange={handleValueChange}
      disabled={disabled || readOnly}
    />
  )
}

export const documentStartControls = defineCustomControls({
  documentStart: DocumentStartControl,
})

const documentStartCustomField =
  createCustomField<typeof documentStartControls>()

/** The "Start from" picker; its value is the id of a node in the start tree. */
export function documentStartField(intl: IntlShape) {
  return documentStartCustomField(
    field
      .string()
      .min(1, { message: intl.formatMessage(messages.startRequired) }),
    {
      label: intl.formatMessage(messages.startLabel),
      control: { name: 'documentStart' },
    },
  )
}
