'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  useCallback,
  useMemo,
  useState,
} from 'react'

import { useIntl } from 'react-intl'

import { Field } from '#ui/form/field'

import { messages } from './asset-edit-dialog.lang.js'
import { useAssetNodeRename } from './use-asset-node-rename.js'

export interface AssetNameFieldProps {
  nodeId: string
  name: string
  readOnly?: boolean
}

export function AssetNameField({
  nodeId,
  name,
  readOnly,
}: AssetNameFieldProps) {
  const intl = useIntl()
  const { renameNode } = useAssetNodeRename(nodeId)
  const [value, setValue] = useState(name)

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setValue(event.target.value),
    [],
  )

  const commit = useCallback(() => {
    const trimmed = value.trim()
    if (!trimmed || trimmed === name) {
      setValue(name)
      return
    }
    void renameNode(trimmed).catch(() => setValue(name))
  }, [value, name, renameNode])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        event.currentTarget.blur()
      } else if (event.key === 'Escape') {
        setValue(name)
        event.currentTarget.blur()
      }
    },
    [name],
  )

  const placeholder = intl.formatMessage(messages.namePlaceholder)
  const controlProps = useMemo(
    () => ({
      value,
      placeholder,
      readOnly,
      onChange: handleChange,
      onBlur: commit,
      onKeyDown: handleKeyDown,
    }),
    [value, placeholder, readOnly, handleChange, commit, handleKeyDown],
  )

  return (
    <Field
      label={intl.formatMessage(messages.nameLabel)}
      labelPosition="top"
      controlProps={controlProps}
    />
  )
}
