'use client'

import { useCallback, useId, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { FormActions } from '#app/ui/form-actions'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useAssetWatermarkConfig } from '#cms/assets/use-asset-watermark-config.js'
import { Alert } from '#ui/alert'
import { Dialog } from '#ui/dialog'
import { FormPane } from '#ui/form/form-pane'
import { useJsonFormState } from '#ui/form/json-form'

import { messages } from './asset-edit-dialog.lang.js'
import { AssetMetadataFormShell } from './asset-metadata-form-shell.js'
import {
  buildAssetMetadataFormSchema,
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
export function AssetEditForm({
  nodeId,
  name,
  asset,
  readOnly,
}: AssetEditFormProps) {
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
  const initialData = useMemo(() => seedFormData(asset, name), [asset, name])

  const submitState = useAssetEditSubmit({
    nodeId,
    assetId: asset.rowId,
    saved: initialData,
  })
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    initialData,
    submitState.markDirty,
  )
  const { clearState } = submitState
  const handleReset = useCallback(() => {
    reset()
    clearState()
  }, [reset, clearState])

  return (
    <FormPane.Root>
      <FormPane.Body>
        {loading ? (
          <FormPane.Skeleton />
        ) : (
          <AssetMetadataFormShell
            key={formKey}
            id={formId}
            aria-label={intl.formatMessage(messages.formLabel)}
            title={intl.formatMessage(messages.generalTitle)}
            schemaProps={schemaProps}
            formData={formData}
            extraErrors={submitState.extraErrors}
            readOnly={readOnly}
            onChange={handleChange}
            onSubmit={submitState.handleSubmit}
          />
        )}
      </FormPane.Body>
      {submitState.submitError && (
        <Dialog.Above>
          <Alert
            variant="destructive"
            title={intl.formatMessage(messages.saveFailed)}
          >
            {submitState.submitError}
          </Alert>
        </Dialog.Above>
      )}
      <FormActions
        panel
        form={formId}
        label={intl.formatMessage(messages.save)}
        submittingLabel={intl.formatMessage(messages.saving)}
        submitting={submitState.submitting}
        disabled={!submitState.dirty || readOnly}
        cancelLabel={intl.formatMessage(messages.reset)}
        cancelDisabled={!submitState.dirty}
        onCancel={handleReset}
      />
    </FormPane.Root>
  )
}
