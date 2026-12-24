'use client'

import { useCallback, useState, useLayoutEffect } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useCreateSymbolFromContent } from '#cms/symbol-tree'
import { CreateNodeFormActions, useCreateNodeForm } from '#editor/create-node'
import { FormDialog } from '#ui/form/form-dialog'
import { JsonForm, fieldErrorSchema } from '#ui/form/json-form'

import { useDocumentNavigation } from '../document-navigation.js'
import { convertNodeToSymbol } from './convert-node-to-symbol.js'
import { messages } from './create-symbol-dialog.lang.js'
import {
  type CreateSymbolFormData,
  useCreateSymbolSchemaProps,
} from './create-symbol-schema.js'
import { useCreateSymbolDialog } from './create-symbol-store.js'

const INITIAL_DATA: CreateSymbolFormData = { name: '' }

export function CreateSymbolDialog() {
  const intl = useIntl()
  const schemaProps = useCreateSymbolSchemaProps()
  const navigation = useDocumentNavigation()
  const open = useCreateSymbolDialog((s) => s.open)
  const nodeId = useCreateSymbolDialog((s) => s.nodeId)
  const close = useCreateSymbolDialog((s) => s.close)
  const createSymbol = useCreateSymbolFromContent()

  const [formData, setFormData] = useState<CreateSymbolFormData>(INITIAL_DATA)
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()

  useLayoutEffect(() => {
    if (!open) return
    setFormData(INITIAL_DATA)
    clearExtraErrors()
  }, [open, clearExtraErrors])

  const handleChange = useCallback(
    (event: IChangeEvent<CreateSymbolFormData>) => {
      setFormData(event.formData ?? INITIAL_DATA)
      clearExtraErrors()
    },
    [clearExtraErrors],
  )

  const symbolErrorSchema = useCallback(
    (error: unknown) => {
      const message =
        error instanceof Error
          ? error.message
          : intl.formatMessage(messages.createFailed)
      return fieldErrorSchema(message, 'name')
    },
    [intl],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateSymbolFormData>) => {
      if (!navigation || !nodeId) return
      const name = (event.formData?.name ?? '').trim()
      return submit(
        () =>
          convertNodeToSymbol(navigation.currentDoc, createSymbol, {
            nodeId,
            name,
          }),
        () => {
          close()
        },
        symbolErrorSchema,
      )
    },
    [navigation, nodeId, createSymbol, submit, symbolErrorSchema, close],
  )

  return (
    <FormDialog
      open={open}
      label={intl.formatMessage(messages.createSymbol)}
      onClose={close}
    >
      <JsonForm<CreateSymbolFormData>
        title={intl.formatMessage(messages.createSymbol)}
        schema={schemaProps.jsonSchema}
        uiSchema={schemaProps.uiSchema}
        validator={schemaProps.validator}
        formData={formData}
        extraErrors={extraErrors}
        onChange={handleChange}
        onSubmit={handleSubmit}
      >
        <CreateNodeFormActions submitting={submitting} onCancel={close} />
      </JsonForm>
    </FormDialog>
  )
}
