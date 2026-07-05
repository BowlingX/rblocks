'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { builtinControls } from '#fields/controls'
import { Alert } from '#ui/alert'
import {
  CustomControlProvider,
  JsonForm,
  useJsonFormState,
} from '#ui/form/json-form'

import { messages } from './asset-edit-dialog.lang.js'
import { AssetEditFormActions } from './asset-edit-form-actions.js'
import {
  type AssetMetadataFormValues,
  buildAssetMetadataFormSchema,
  seedFormData,
} from './asset-metadata-schema.js'
import { assetTagsControls } from './asset-tags-control.js'
import { useAssetMetadataSubmit } from './use-asset-metadata-submit.js'

export interface AssetEditFormProps {
  asset: AssetGalleryAssetFragment
  readOnly?: boolean
}

/**
 * Metadata form for a single asset: built-in `altText`/`tags` fields merged
 * with the workspace's `assetMetadataSchema`. Unknown keys round-trip through
 * `customMetadata`; the mutation payload re-selects the gallery fragment so
 * the normalized cache updates rows without a refetch.
 */
export function AssetEditForm({ asset, readOnly }: AssetEditFormProps) {
  const intl = useIntl()
  const { assetMetadataSchema, customControls } = useWorkspaceConfig()

  const schemaProps = useMemo(
    () => buildAssetMetadataFormSchema(intl, assetMetadataSchema),
    [assetMetadataSchema, intl],
  )
  const initialData = useMemo(() => seedFormData(asset), [asset])
  const controls = useMemo(
    () => ({ ...customControls, ...assetTagsControls, ...builtinControls }),
    [customControls],
  )

  const submitState = useAssetMetadataSubmit(asset.rowId)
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
    <CustomControlProvider controls={controls}>
      <JsonForm<AssetMetadataFormValues>
        key={formKey}
        plain
        aria-label={intl.formatMessage(messages.formLabel)}
        schema={schemaProps.jsonSchema}
        uiSchema={schemaProps.uiSchema}
        validator={schemaProps.validator}
        formData={formData}
        readonly={readOnly}
        onChange={handleChange}
        onSubmit={submitState.handleSubmit}
      >
        {submitState.submitError && (
          <Alert
            variant="destructive"
            title={intl.formatMessage(messages.saveFailed)}
          >
            {submitState.submitError}
          </Alert>
        )}
        <AssetEditFormActions
          dirty={submitState.dirty}
          loading={submitState.loading}
          readOnly={readOnly}
          onReset={handleReset}
        />
      </JsonForm>
    </CustomControlProvider>
  )
}
