import type { UiSchema } from '@rjsf/utils'
import type { IntlShape } from 'react-intl'

import { pick } from 'es-toolkit'
import { z } from 'zod'

import type { AssetWatermarkSetting } from '#cms/assets/watermark.js'
import type { AssetMetadataOverride } from '#fields/asset/types.js'

import {
  fromWatermarkFormValue,
  toWatermarkFormValue,
  watermarkField,
  type WatermarkFormValue,
} from '#cms/assets/watermark-field.js'
import { ASSET_CAPTION_MAX_LENGTH } from '#fields/asset/control-names.js'
import { field } from '#schema'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema'

import type { ImageEditValue } from './image-edit-value.js'

import { messages } from './image-edit-dialog.lang.js'

export interface ImageEditFormValues {
  alt?: string
  priority?: boolean
  caption?: string
  watermark?: WatermarkFormValue
  metadata?: Record<string, unknown>
}

/** Which optional fields the form shows; a hidden one keeps its stored value. */
export interface ImageEditFormFields {
  /** The asset's own alt text, shown while the placement sets none. */
  alt?: string | null
  /** The asset's own caption, shown while the placement sets none; absent hides the field. */
  caption?: { inherited: string | null } | null
  /** The asset's own watermark, which the group starts from; absent hides the group. */
  watermark?: AssetWatermarkSetting | null
  visibleKeys: readonly string[]
}

interface ImageEditOverrideOptions {
  /** The value in effect while the placement sets none. */
  inherited?: unknown
}

interface ImageEditFormOverrides {
  /** The visible overridable dot paths, each already optional. */
  shape: Record<string, z.core.$ZodType>
  optionsByKey: Record<string, ImageEditOverrideOptions>
  collapsed: boolean
}

function withOverrideOptions(
  ui: UiSchema = {},
  { inherited }: ImageEditOverrideOptions,
) {
  const options = ui['ui:options'] ?? {}
  return {
    ...ui,
    ...(inherited != null && { 'ui:placeholder': String(inherited) }),
    'ui:options':
      'controlName' in options
        ? {
            ...options,
            controlOptions: {
              ...(options['controlOptions'] as Record<string, unknown>),
              inherited,
            },
          }
        : options,
  }
}

function overridesUiSchema(
  ui: UiSchema = {},
  optionsByKey: ImageEditFormOverrides['optionsByKey'],
) {
  const next = { ...ui }
  for (const [key, options] of Object.entries(optionsByKey)) {
    next[key] = withOverrideOptions(next[key], options)
  }
  return next
}

function captionField(intl: IntlShape, inherited: string | null) {
  return field
    .string({
      label: intl.formatMessage(messages.captionLabel),
      placeholder: inherited ?? intl.formatMessage(messages.captionPlaceholder),
    })
    .max(ASSET_CAPTION_MAX_LENGTH)
    .optional()
}

/** One form over every per-placement detail; each overridable key shows the asset's own value until set. */
export function buildImageEditFormSchema(
  intl: IntlShape,
  {
    alt,
    caption,
    watermark,
    overrides,
  }: Omit<ImageEditFormFields, 'visibleKeys'> & {
    overrides: ImageEditFormOverrides | null
  },
) {
  const props = createFormSchemaProps(
    z.object({
      alt: field
        .string({
          label: intl.formatMessage(messages.altLabel),
          placeholder: alt ?? intl.formatMessage(messages.altPlaceholder),
        })
        .optional(),
      priority: field.boolean({
        label: intl.formatMessage(messages.priorityLabel),
        description: intl.formatMessage(messages.priorityHelp),
      }),
      ...(caption && { caption: captionField(intl, caption.inherited) }),
      ...(watermark && {
        watermark: watermarkField(intl, watermark),
      }),
      ...(overrides && {
        metadata: field.object(overrides.shape, {
          label: intl.formatMessage(messages.overridesLabel),
          widget: overrides.collapsed ? 'collapsed' : 'object',
        }),
      }),
    }),
  )
  if (!overrides) return props
  return {
    ...props,
    uiSchema: {
      ...props.uiSchema,
      metadata: overridesUiSchema(
        props.uiSchema['metadata'],
        overrides.optionsByKey,
      ),
    },
  }
}

export function toImageEditFormValues(
  value: ImageEditValue,
  {
    watermark,
    visibleKeys,
  }: Pick<ImageEditFormFields, 'watermark' | 'visibleKeys'>,
) {
  const { alt, priority, caption, metadata } = value
  return {
    alt: alt ?? undefined,
    priority,
    caption: caption || undefined,
    watermark: watermark
      ? toWatermarkFormValue(
          value.watermark ?? watermark.show,
          value.watermarkPosition,
        )
      : undefined,
    metadata: Object.fromEntries(
      visibleKeys.flatMap((key) =>
        metadata?.[key] === undefined ? [] : [[key, metadata[key]]],
      ),
    ),
  }
}

function isOverrideValue(
  value: unknown,
): value is AssetMetadataOverride[string] {
  return (
    (typeof value === 'string' && value !== '') || typeof value === 'number'
  )
}

// An emptied field keeps a caption the bubble menu switched off.
function captionOf(text: string | undefined, previous: string | null) {
  return text || (previous === '' ? '' : null)
}

function metadataOf(
  form: ImageEditFormValues['metadata'],
  previous: AssetMetadataOverride | null,
  visibleKeys: readonly string[],
) {
  const merged = { ...previous }
  for (const key of visibleKeys) {
    const next = form?.[key]
    if (isOverrideValue(next)) merged[key] = next
    else delete merged[key]
  }
  return Object.keys(merged).length === 0 ? null : merged
}

// The asset's own state is stored as no override, so a later change of the asset still reaches this placement.
function watermarkOf(
  form: ImageEditFormValues['watermark'],
  previous: ImageEditValue,
  asset: ImageEditFormFields['watermark'],
) {
  if (!asset || !form) return pick(previous, ['watermark', 'watermarkPosition'])
  const { show, position } = fromWatermarkFormValue(form)
  return {
    watermark: show === asset.show ? null : show,
    watermarkPosition: position,
  }
}

/** The draft fields the form owns; a hidden field and keys outside `visibleKeys` keep their stored value. */
export function fromImageEditFormValues(
  form: ImageEditFormValues,
  previous: ImageEditValue,
  { caption, watermark, visibleKeys }: ImageEditFormFields,
) {
  return {
    alt: form.alt ?? null,
    priority: form.priority ?? false,
    caption: caption
      ? captionOf(form.caption, previous.caption)
      : previous.caption,
    ...watermarkOf(form.watermark, previous, watermark),
    metadata: metadataOf(form.metadata, previous.metadata, visibleKeys),
  } satisfies Partial<ImageEditValue>
}
