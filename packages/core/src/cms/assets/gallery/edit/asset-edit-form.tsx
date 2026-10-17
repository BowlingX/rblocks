'use client'

import { startTransition, useCallback, useId, useMemo, useState } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'
import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { FormActions } from '#app/ui/form-actions'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useAssetWatermarkConfig } from '#cms/assets/use-asset-watermark-config.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { FormPane } from '#ui/form/form-pane'
import { useJsonFormState, withFormDefaults } from '#ui/form/json-form'

import { ReloadAssetGalleryAssetQuery } from '../operations.js'
import { messages } from './asset-edit-dialog.lang.js'
import { AssetMetadataFormShell } from './asset-metadata-form-shell.js'
import {
  buildAssetMetadataFormSchema,
  pendingChanges,
  seedFormData,
} from './asset-metadata-schema.js'
import { useAssetEditSubmit } from './use-asset-edit-submit.js'

export interface AssetEditFormProps {
  /** Tree node carrying the asset's name. */
  nodeId: string
  name: string
  asset: AssetGalleryAssetFragment
  readOnly?: boolean
}

/**
 * Settings form for a single asset: the required name, the built-in fields (alt text, caption, tags,
 * watermark) and the workspace's `assetMetadataSchema`. A save renames the tree node and updates the
 * metadata, each only when it changed; unknown keys round-trip through `customMetadata`.
 */
export function AssetEditForm(props: AssetEditFormProps) {
  const client = useApolloClient()
  const [generation, setGeneration] = useState(0)
  const assetId = props.asset.rowId
  const reload = useCallback(() => {
    void client
      .query({
        query: ReloadAssetGalleryAssetQuery,
        variables: { id: assetId },
        fetchPolicy: 'network-only',
      })
      .then(
        () => startTransition(() => setGeneration((current) => current + 1)),
        () => {},
      )
  }, [client, assetId])
  return <AssetEditFormBody key={generation} {...props} onReload={reload} />
}

function SubmitErrorAlert({
  error,
  onReload,
}: {
  error: { message: string; conflict: boolean }
  onReload: () => void
}) {
  const intl = useIntl()
  return (
    <Dialog.Above>
      <Alert
        variant="destructive"
        title={intl.formatMessage(messages.saveFailed)}
        action={
          error.conflict ? (
            <Button size="sm" variant="secondary" onClick={onReload}>
              {intl.formatMessage(messages.reload)}
            </Button>
          ) : undefined
        }
      >
        {error.message}
      </Alert>
    </Dialog.Above>
  )
}

function useAssetEditState(
  { nodeId, name, asset }: AssetEditFormProps,
  schema: ConvertedSchema,
) {
  const initialData = useMemo(
    () => withFormDefaults(schema, seedFormData(asset, name)),
    [schema, asset, name],
  )
  const [revision, setRevision] = useState(asset.revision)
  const submitState = useAssetEditSubmit({
    nodeId,
    assetId: asset.rowId,
    saved: initialData,
    revision,
    onSaved: setRevision,
  })
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    initialData,
    submitState.clearExtraErrors,
  )
  const dirty = useMemo(() => {
    const { name: renamed, metadata } = pendingChanges(formData, initialData)
    return renamed !== null || metadata !== null
  }, [formData, initialData])
  const { clearState } = submitState
  const handleReset = useCallback(() => {
    reset()
    setRevision(asset.revision)
    clearState()
  }, [reset, asset.revision, clearState])
  return {
    ...submitState,
    dirty,
    formData,
    handleChange,
    formKey,
    handleReset,
  }
}

function AssetEditFormBody(
  props: AssetEditFormProps & { onReload: () => void },
) {
  const { asset, readOnly } = props
  const intl = useIntl()
  const formId = useId()
  const { assetMetadataSchema } = useWorkspaceConfig()
  const image = asset.category === 'image'
  const { config: watermarkConfig, loading } = useAssetWatermarkConfig(!image)

  const schemaProps = useMemo(
    () =>
      buildAssetMetadataFormSchema(intl, {
        userSchema: assetMetadataSchema,
        watermarkConfig,
      }),
    [assetMetadataSchema, intl, watermarkConfig],
  )
  const state = useAssetEditState(props, schemaProps)

  return (
    <FormPane.Root>
      <FormPane.Body>
        {loading ? (
          <FormPane.Skeleton />
        ) : (
          <AssetMetadataFormShell
            key={state.formKey}
            id={formId}
            aria-label={intl.formatMessage(messages.formLabel)}
            title={intl.formatMessage(messages.generalTitle)}
            schemaProps={schemaProps}
            formData={state.formData}
            extraErrors={state.extraErrors}
            readOnly={readOnly || state.submitting}
            onChange={state.handleChange}
            onSubmit={state.handleSubmit}
          />
        )}
      </FormPane.Body>
      {state.submitError && (
        <SubmitErrorAlert error={state.submitError} onReload={props.onReload} />
      )}
      <FormActions
        panel
        form={formId}
        label={intl.formatMessage(messages.save)}
        submittingLabel={intl.formatMessage(messages.saving)}
        submitting={state.submitting}
        disabled={!state.dirty || readOnly}
        cancelLabel={intl.formatMessage(messages.reset)}
        cancelDisabled={!state.dirty}
        onCancel={state.handleReset}
      />
    </FormPane.Root>
  )
}
