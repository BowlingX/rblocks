import type { IntlShape } from 'react-intl'

import { z } from 'zod'

import type { AssetMetadataSchema } from '#fields/asset/types.js'
import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import { field } from '#schema'
import {
  type ConvertedSchema,
  createFormSchemaProps,
} from '#ui/form/json-form/json-schema'

import { messages } from './asset-edit-dialog.lang.js'
import { assetTagsCustomField } from './asset-tags-control.js'

const BUILT_IN_KEYS = new Set(['altText', 'tags'])

export type AssetMetadataFormValues = Record<string, unknown>

export interface AssetMetadataInput {
  altText: string | null
  tags: string[]
  customMetadata: Record<string, unknown>
}

function buildBuiltInShape(intl: IntlShape): Record<string, z.core.$ZodType> {
  return {
    altText: field
      .string({
        label: intl.formatMessage(messages.altTextLabel),
        placeholder: intl.formatMessage(messages.altTextPlaceholder),
      })
      .optional(),
    tags: assetTagsCustomField(field.array(field.string()), {
      label: intl.formatMessage(messages.tagsLabel),
      placeholder: intl.formatMessage(messages.tagsPlaceholder),
      control: { name: 'assetTags' },
    }).optional(),
  }
}

export function buildAssetMetadataFormSchema(
  intl: IntlShape,
  userSchema?: AssetMetadataSchema,
): ConvertedSchema {
  const shape: Record<string, z.core.$ZodType> = buildBuiltInShape(intl)
  for (const [key, fieldSchema] of Object.entries(userSchema?.shape ?? {})) {
    if (BUILT_IN_KEYS.has(key)) continue
    shape[key] = fieldSchema
  }
  return createFormSchemaProps(z.object(shape))
}

function customMetadataEntries(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !BUILT_IN_KEYS.has(key)),
  )
}

export function seedFormData(
  asset: AssetGalleryAssetFragment,
): AssetMetadataFormValues {
  return {
    ...customMetadataEntries(asset.customMetadata),
    altText: asset.altText ?? '',
    tags: asset.tags.filter((tag): tag is string => typeof tag === 'string'),
  }
}

export function splitFormData(
  values: AssetMetadataFormValues,
): AssetMetadataInput {
  const customMetadata: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(values)) {
    if (BUILT_IN_KEYS.has(key) || value === undefined) continue
    customMetadata[key] = value
  }
  const altText = values['altText']
  const tags = values['tags']
  return {
    altText:
      typeof altText === 'string' && altText.trim() !== '' ? altText : null,
    tags: Array.isArray(tags)
      ? tags.filter(
          (tag): tag is string => typeof tag === 'string' && tag.trim() !== '',
        )
      : [],
    customMetadata,
  }
}
