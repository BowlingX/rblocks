import type { IntlShape } from 'react-intl'

import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

import type { Anchor } from '#cms/assets/anchor.js'
import type { AssetWatermarkConfig } from '#cms/assets/watermark.js'
import type { AssetMetadataSchema } from '#fields/asset/types.js'
import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import {
  fromWatermarkFormValue,
  toWatermarkFormValue,
  watermarkField,
} from '#cms/assets/watermark-field.js'
import { field } from '#schema'
import { registerCmsMeta } from '#schema/registry.js'
import {
  type ConvertedSchema,
  createFormSchemaProps,
} from '#ui/form/json-form/json-schema'
import { canonicalJson } from '#utils/canonical-json'

import { messages } from './asset-edit-dialog.lang.js'
import { assetTagsCustomField } from './asset-tags-control.js'

export const NAME_KEY = 'name'
const CUSTOM_KEY = 'metadata'

export type AssetMetadataFormValues = Record<string, unknown>

export interface AssetMetadataInput {
  altText: string | null
  caption: string | null
  watermark: boolean
  watermarkPosition: Anchor | null
  tags: string[]
  customMetadata: Record<string, unknown>
}

function buildBuiltInShape(intl: IntlShape): Record<string, z.core.$ZodType> {
  const nameRequired = intl.formatMessage(messages.nameRequired)
  return {
    [NAME_KEY]: registerCmsMeta(
      z.string({ error: nameRequired }).trim().min(1, { error: nameRequired }),
      {
        label: intl.formatMessage(messages.nameLabel),
        placeholder: intl.formatMessage(messages.namePlaceholder),
      },
    ),
    altText: field
      .string({
        label: intl.formatMessage(messages.altTextLabel),
        placeholder: intl.formatMessage(messages.altTextPlaceholder),
      })
      .optional(),
    caption: field
      .string({ label: intl.formatMessage(messages.captionLabel) })
      .optional(),
    tags: assetTagsCustomField(field.array(field.string()), {
      label: intl.formatMessage(messages.tagsLabel),
      placeholder: intl.formatMessage(messages.tagsPlaceholder),
      control: { name: 'assetTags' },
    }).optional(),
  }
}

export interface AssetMetadataFormOptions {
  userSchema?: AssetMetadataSchema
  /** Adds the watermark group while `enabled`; absent for videos and files. */
  watermarkConfig?: AssetWatermarkConfig | null
}

export function buildAssetMetadataFormSchema(
  intl: IntlShape,
  { userSchema, watermarkConfig }: AssetMetadataFormOptions = {},
): ConvertedSchema {
  const shape = buildBuiltInShape(intl)
  if (watermarkConfig?.enabled) {
    shape['watermark'] = watermarkField(intl, watermarkConfig)
  }
  if (userSchema && Object.keys(userSchema.shape).length > 0) {
    shape[CUSTOM_KEY] = field.object(userSchema.shape, {
      label: intl.formatMessage(messages.metadataTitle),
    })
  }
  return createFormSchemaProps(z.object(shape))
}

function customMetadataOf(value: unknown): Record<string, unknown> {
  if (!isPlainObject(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  )
}

export function seedFormData(
  asset: AssetGalleryAssetFragment,
  name: string,
): AssetMetadataFormValues {
  return {
    [CUSTOM_KEY]: customMetadataOf(asset.customMetadata),
    [NAME_KEY]: name,
    altText: asset.altText ?? '',
    caption: asset.caption ?? '',
    watermark: toWatermarkFormValue(asset.watermark, asset.watermarkPosition),
    tags: asset.tags.filter((tag): tag is string => typeof tag === 'string'),
  }
}

function watermarkOf(value: unknown) {
  const { show, position } = fromWatermarkFormValue(value)
  return { watermark: show, watermarkPosition: position }
}

function textOrNull(value: unknown) {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

export function splitFormData(
  values: AssetMetadataFormValues,
): AssetMetadataInput {
  const tags = values['tags']
  return {
    altText: textOrNull(values['altText']),
    caption: textOrNull(values['caption']),
    ...watermarkOf(values['watermark']),
    tags: Array.isArray(tags)
      ? tags.filter(
          (tag): tag is string => typeof tag === 'string' && tag.trim() !== '',
        )
      : [],
    customMetadata: customMetadataOf(values[CUSTOM_KEY]),
  }
}

function nameOf(values: AssetMetadataFormValues) {
  const name = values[NAME_KEY]
  return typeof name === 'string' ? name.trim() : ''
}

/** What a save has to write: the trimmed node name and the asset metadata, each `null` while it matches `saved`. */
export function pendingChanges(
  values: AssetMetadataFormValues,
  saved: AssetMetadataFormValues,
) {
  const name = nameOf(values)
  const metadata = splitFormData(values)
  return {
    name: name === nameOf(saved) ? null : name,
    metadata:
      canonicalJson(metadata) === canonicalJson(splitFormData(saved))
        ? null
        : metadata,
  }
}
