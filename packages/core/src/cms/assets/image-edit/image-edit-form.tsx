'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { pick } from 'es-toolkit'
import { useIntl } from 'react-intl'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { metadataValueAt } from '#cms/assets/metadata-path.js'
import { useAssetWatermarkConfig } from '#cms/assets/use-asset-watermark-config.js'
import { assetWatermarkSetting } from '#cms/assets/watermark.js'
import { pickOverridable } from '#fields/asset/overrides.js'
import { Alert } from '#ui/alert'
import { Dialog } from '#ui/dialog'
import { FormPane } from '#ui/form/form-pane'

import type { ImageEditValue } from './image-edit-value.js'

import { useAssetRecord } from '../asset-records-context.js'
import { AssetMetadataFormShell } from '../gallery/edit/asset-metadata-form-shell.js'
import { messages } from './image-edit-dialog.lang.js'
import {
  buildImageEditFormSchema,
  fromImageEditFormValues,
  type ImageEditFormValues,
  toImageEditFormValues,
} from './image-edit-form-schema.js'
import styles from './styles.module.css'

const NO_KEYS: readonly string[] = []

function usePickedShape(keys: readonly string[] | undefined) {
  const schema = useOptionalWorkspaceConfig()?.assetMetadataSchema
  return useMemo(() => {
    if (!keys) return { shape: null, error: null }
    try {
      if (!schema) throw new Error('No `assetMetadataSchema` is configured.')
      return { shape: pickOverridable(schema, keys).schema.shape, error: null }
    } catch (error) {
      return { shape: null, error: String(error) }
    }
  }, [schema, keys])
}

function useImageEditOverrides(
  customMetadata: Record<string, unknown> | null | undefined,
  overrideKeys: readonly string[] | undefined,
  initialMetadata: ImageEditValue['metadata'],
) {
  const { shape, error } = usePickedShape(overrideKeys)
  const visibleKeys = shape && overrideKeys ? overrideKeys : NO_KEYS

  const overrides = useMemo(() => {
    if (!shape || visibleKeys.length === 0) return null
    return {
      shape: pick(shape, [...visibleKeys]),
      optionsByKey: Object.fromEntries(
        visibleKeys.map((key) => [
          key,
          { inherited: metadataValueAt(customMetadata, key) },
        ]),
      ),
      collapsed: !visibleKeys.some(
        (key) => initialMetadata?.[key] !== undefined,
      ),
    }
  }, [shape, visibleKeys, customMetadata, initialMetadata])

  return { overrides, visibleKeys, error }
}

function useImageEditFields(
  record: ReturnType<typeof useAssetRecord>,
  caption: boolean,
  visibleKeys: readonly string[],
) {
  const { config, loading } = useAssetWatermarkConfig()
  const inheritedAlt = record?.altText ?? null
  const inheritedCaption = record?.caption ?? null
  const watermark = useMemo(
    () => assetWatermarkSetting(config, record),
    [config, record],
  )
  const fields = useMemo(
    () => ({
      alt: inheritedAlt,
      caption: caption ? { inherited: inheritedCaption } : null,
      watermark,
      visibleKeys,
    }),
    [inheritedAlt, caption, inheritedCaption, watermark, visibleKeys],
  )
  return { fields, loading }
}

export interface ImageEditFormProps {
  assetId: string
  caption?: boolean
  /** The field's `overridable` dot paths, picked from the workspace's asset metadata schema. */
  overrideKeys?: readonly string[]
  /** The value the dialog opened with; decides whether the overrides start expanded. */
  initial: ImageEditValue
  draft: ImageEditValue
  onChange: (patch: Partial<ImageEditValue>) => void
  readOnly?: boolean
}

/** Alt text, priority, caption, watermark and the overridable asset metadata of one placement; clearing a field returns to the asset's value. */
export function ImageEditForm({
  assetId,
  caption = false,
  overrideKeys,
  initial,
  draft,
  onChange,
  readOnly,
}: ImageEditFormProps) {
  const intl = useIntl()
  const record = useAssetRecord(assetId)
  const { overrides, visibleKeys, error } = useImageEditOverrides(
    record?.customMetadata,
    overrideKeys,
    initial.metadata,
  )
  const { fields, loading } = useImageEditFields(record, caption, visibleKeys)
  const schemaProps = useMemo(
    () => buildImageEditFormSchema(intl, { ...fields, overrides }),
    [intl, fields, overrides],
  )
  const formData = useMemo(
    () => toImageEditFormValues(draft, fields),
    [draft, fields],
  )
  const handleChange = useCallback(
    (event: IChangeEvent<ImageEditFormValues>) => {
      if (!event.formData) return
      onChange(fromImageEditFormValues(event.formData, draft, fields))
    },
    [draft, fields, onChange],
  )

  return (
    <FormPane.Body className={styles['details']}>
      <Dialog.Banner variant="info">
        {intl.formatMessage(messages.placementNotice)}
      </Dialog.Banner>
      {loading ? (
        <FormPane.Skeleton />
      ) : (
        <AssetMetadataFormShell<ImageEditFormValues>
          title={intl.formatMessage(messages.detailsLabel)}
          schemaProps={schemaProps}
          formData={formData}
          onChange={handleChange}
          readOnly={readOnly}
        />
      )}
      {error !== null && (
        <Alert
          variant="destructive"
          layout="banner"
          title={intl.formatMessage(messages.overridesInvalid)}
        >
          {error}
        </Alert>
      )}
    </FormPane.Body>
  )
}
