'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { useIntl } from 'react-intl'

import { useCreateSymbol } from '#cms/symbol-tree'
import {
  CreateNodeFormActions,
  slugify,
  useCreateNodeForm,
} from '#editor/create-node'
import { Dialog } from '#ui/dialog'
import { JsonForm, fieldErrorSchema } from '#ui/form/json-form'
import { framelessPanels } from '#ui/panel'

import { useDocumentNavigation } from '../document-navigation.js'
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
  const createSymbol = useCreateSymbol()

  const [formData, setFormData] = useState<CreateSymbolFormData>(INITIAL_DATA)
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()

  useIsoLayoutEffect(() => {
    if (!open) return
    setFormData(INITIAL_DATA)
    clearExtraErrors()
  }, [open, clearExtraErrors])

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) return
      close()
    },
    [close],
  )

  const handleCancel = useCallback(
    () => handleOpenChange(false),
    [handleOpenChange],
  )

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
        () => {
          // FIXME: Leaves symbol behind when creation does not succeed
          const { symbolId, refNodeId, symbolDoc } =
            navigation.currentDoc.createSymbolFromNode(nodeId)
          navigation.currentDoc.setNodeName(refNodeId, name)
          return createSymbol({
            symbolId,
            symbolDoc,
            name,
            slug: slugify(name) || symbolId.slice(0, 8),
          })
        },
        () => {
          close()
        },
        symbolErrorSchema,
      )
    },
    [navigation, nodeId, createSymbol, submit, symbolErrorSchema, close],
  )

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup
          aria-label={intl.formatMessage(messages.createSymbol)}
          className={framelessPanels}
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
            <CreateNodeFormActions
              submitting={submitting}
              onCancel={handleCancel}
            />
          </JsonForm>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
