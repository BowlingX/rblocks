import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

import type {
  ArrayFieldMeta,
  DiscriminatedUnionFieldMeta,
  UnionFieldMeta,
} from '#schema/types.js'

import { fieldMetaCarrier, getFieldMeta } from '#schema/field-meta.js'
import { unwrapZodSchema } from '#schema/unwrap.js'

import {
  discriminatorValues,
  hasBooleanDiscriminator,
  type ZodDiscriminatedUnionLike,
} from './discriminated-union.js'
import { getEmptyValue } from './empty-value.js'
import { intersectionSchemas } from './intersection.js'
import {
  applyDiscriminatorMessages,
  applyFieldMessages,
} from './ui-messages.js'
import {
  applyBaseMeta,
  applyControlMeta,
  applyWidgetMeta,
} from './widget-meta.js'

type FieldMeta = ReturnType<typeof getFieldMeta>

export function buildUiSchema(zodSchema: z.ZodType, jsonSchema?: RJSFSchema) {
  const uiSchema: UiSchema = {}

  const unwrapped = unwrapZodSchema(zodSchema)

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodType>

    for (const [key, fieldSchema] of Object.entries(shape)) {
      const fieldJsonSchema = jsonSchema?.properties?.[key] as
        | RJSFSchema
        | undefined
      const fieldUi = buildFieldUiSchema(fieldSchema, fieldJsonSchema)
      if (Object.keys(fieldUi).length > 0) {
        uiSchema[key] = fieldUi
      }
    }
  }

  applyIntersection(unwrapped, jsonSchema, uiSchema, buildUiSchema)

  return uiSchema
}

function buildFieldUiSchema(zodField: z.ZodType, jsonSchema?: RJSFSchema) {
  const uiSchema: UiSchema = {}

  const emptyValue = getEmptyValue(zodField)
  if (emptyValue !== false) {
    uiSchema['ui:options'] = { emptyValue }
  }

  const unwrapped = unwrapZodSchema(zodField)
  const meta = getFieldMeta(zodField)

  applyFieldMessages(zodField, uiSchema)
  applyArrayOptions(unwrapped, meta, uiSchema)

  if (meta && applyFieldMeta(meta, zodField, jsonSchema, uiSchema)) {
    return uiSchema
  }

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    buildDiscriminatedUnionUiSchema(
      zodField,
      unwrapped as unknown as ZodDiscriminatedUnionLike,
      meta,
      uiSchema,
    )
    return uiSchema
  }

  if (unwrapped instanceof z.ZodUnion) {
    applyUnionOptions(unwrapped, meta, jsonSchema, uiSchema)
    return uiSchema
  }

  applyArrayItems(unwrapped, meta, jsonSchema, uiSchema)
  applyRecordValues(unwrapped, jsonSchema, uiSchema)
  applyObjectShape(unwrapped, uiSchema)
  applyIntersection(unwrapped, jsonSchema, uiSchema, buildFieldUiSchema)

  return uiSchema
}

/** Both sides of `.and()` describe the same value, so their field options share one level. */
function applyIntersection(
  unwrapped: z.ZodType,
  jsonSchema: RJSFSchema | undefined,
  uiSchema: UiSchema,
  build: (side: z.ZodType, sideJson?: RJSFSchema) => UiSchema,
) {
  for (const [side, sideJson] of intersectionSchemas(unwrapped, jsonSchema)) {
    for (const [key, value] of Object.entries(build(side, sideJson))) {
      const current: unknown = uiSchema[key]
      uiSchema[key] =
        isPlainObject(current) && isPlainObject(value)
          ? { ...current, ...value }
          : value
    }
  }
}

function applyArrayOptions(
  unwrapped: z.ZodType,
  meta: FieldMeta,
  uiSchema: UiSchema,
) {
  if (!(unwrapped instanceof z.ZodArray)) return
  const arrayMeta = meta as ArrayFieldMeta | undefined
  uiSchema['ui:options'] = {
    ...uiSchema['ui:options'],
    copyable: arrayMeta?.copyable ?? true,
    orderable: arrayMeta?.orderable ?? true,
    ...(arrayMeta?.previewField !== undefined && {
      previewField: arrayMeta.previewField,
    }),
  }
}

function applyFieldMeta(
  meta: NonNullable<FieldMeta>,
  zodField: z.ZodType,
  jsonSchema: RJSFSchema | undefined,
  uiSchema: UiSchema,
) {
  applyBaseMeta(meta, uiSchema)

  if (applyControlMeta(meta, uiSchema)) return true

  const disposition = applyWidgetMeta(meta, uiSchema)
  if (disposition === 'external') {
    applyExternalWidget(zodField, jsonSchema, uiSchema)
    return true
  }
  return disposition === 'terminal'
}

function applyExternalWidget(
  zodField: z.ZodType,
  jsonSchema: RJSFSchema | undefined,
  uiSchema: UiSchema,
) {
  uiSchema['ui:options'] = {
    ...uiSchema['ui:options'],
    external: true,
  }

  const carrier = fieldMetaCarrier(zodField)
  if (!(carrier instanceof z.ZodLazy)) {
    throw new TypeError('An external field keeps its resolver input in z.lazy.')
  }
  const innerField = carrier.unwrap() as z.ZodType

  const innerUi = buildFieldUiSchema(innerField, jsonSchema)
  Object.assign(uiSchema, innerUi, {
    'ui:options': {
      ...innerUi['ui:options'],
      ...uiSchema['ui:options'],
    },
  })

  const unwrappedField = unwrapZodSchema(innerField)
  if (
    unwrappedField instanceof z.ZodObject ||
    unwrappedField instanceof z.ZodDiscriminatedUnion
  ) {
    uiSchema['ui:field'] = 'ExternalField'
  }
}

function isSingleLiteral(schema: z.ZodType) {
  const unwrapped = unwrapZodSchema(schema)
  return unwrapped instanceof z.ZodLiteral && unwrapped.values.size === 1
}

function applyUnionOptions(
  unwrapped: z.ZodType,
  meta: FieldMeta,
  jsonSchema: RJSFSchema | undefined,
  uiSchema: UiSchema,
) {
  const unionMeta = meta as UnionFieldMeta | undefined
  const def = (
    unwrapped as unknown as { _zod: { def: { options: z.ZodType[] } } }
  )._zod.def
  const optionSchemas = (jsonSchema?.anyOf ?? []) as RJSFSchema[]

  const optionUiSchemas = def.options.map((opt, i) => {
    const optUi = buildFieldUiSchema(opt, optionSchemas[i])
    if (isSingleLiteral(opt)) {
      optUi['ui:widget'] = 'hidden'
    }
    if (unionMeta?.optionLabels?.[i]) {
      optUi['ui:title'] = unionMeta.optionLabels[i]
    }
    return optUi
  })

  uiSchema['anyOf'] = optionUiSchemas
}

function applyRecordValues(
  unwrapped: z.ZodType,
  jsonSchema: RJSFSchema | undefined,
  uiSchema: UiSchema,
) {
  if (!(unwrapped instanceof z.ZodRecord)) return
  const valuesUi = buildFieldUiSchema(
    unwrapped.valueType as z.ZodType,
    jsonSchema?.additionalProperties as RJSFSchema | undefined,
  )
  if (Object.keys(valuesUi).length > 0) {
    uiSchema['additionalProperties'] = valuesUi
  }
}

function applyArrayItems(
  unwrapped: z.ZodType,
  meta: FieldMeta,
  jsonSchema: RJSFSchema | undefined,
  uiSchema: UiSchema,
) {
  if (!('element' in unwrapped) || !unwrapped.element) return

  const itemsJsonSchema = jsonSchema?.items as RJSFSchema | undefined
  const itemsUi = buildFieldUiSchema(
    unwrapped.element as z.ZodType,
    itemsJsonSchema,
  )

  if (Object.keys(itemsUi).length > 0) {
    uiSchema.items = itemsUi
  }

  if (jsonSchema && (meta as ArrayFieldMeta | undefined)?.uniqueItems) {
    jsonSchema.uniqueItems = true
    applyUniqueItemOptions(itemsUi, uiSchema)
  }
}

function applyUniqueItemOptions(itemsUi: UiSchema, uiSchema: UiSchema) {
  const itemEnumNames = itemsUi['ui:enumNames'] as string[] | undefined
  if (itemEnumNames) {
    uiSchema['ui:options'] = {
      ...uiSchema['ui:options'],
      enumNames: itemEnumNames,
    }
  }

  const itemWidget = itemsUi['ui:widget'] as string | undefined
  if (itemWidget) {
    uiSchema['ui:widget'] = itemWidget
  }
}

function applyObjectShape(unwrapped: z.ZodType, uiSchema: UiSchema) {
  if (!('shape' in unwrapped) || !unwrapped.shape) return

  const shape = unwrapped.shape as Record<string, z.ZodType>

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const fieldUi = buildFieldUiSchema(fieldSchema)
    if (Object.keys(fieldUi).length > 0) {
      uiSchema[key] = fieldUi
    }
  }
}

function buildDiscriminatedUnionUiSchema(
  zodField: z.ZodType,
  union: ZodDiscriminatedUnionLike,
  meta: FieldMeta,
  uiSchema: UiSchema,
) {
  const def = union._zod.def
  const discriminatorKey = def.discriminator

  applyDiscriminatorLabels(zodField, def, meta, uiSchema)

  for (const option of def.options) {
    const shape = option.shape as Record<string, z.ZodType>

    for (const [key, fieldSchema] of Object.entries(shape)) {
      if (key === discriminatorKey) continue

      const fieldUi = buildFieldUiSchema(fieldSchema)
      if (Object.keys(fieldUi).length > 0) {
        uiSchema[key] = fieldUi
      }
    }
  }
}

function applyDiscriminatorLabels(
  zodField: z.ZodType,
  def: ZodDiscriminatedUnionLike['_zod']['def'],
  meta: FieldMeta,
  uiSchema: UiSchema,
) {
  const discriminatorKey = def.discriminator
  const {
    discriminatorLabel,
    discriminatorDescription,
    discriminatorWidget,
    optionLabels,
  } = (meta ?? {}) as DiscriminatedUnionFieldMeta

  const discUi: UiSchema = { ...uiSchema[discriminatorKey] }
  applyDiscriminatorMessages(
    zodField,
    def.options.flatMap((opt) => discriminatorValues(opt, discriminatorKey)),
    discUi,
  )

  if (
    discriminatorWidget &&
    !hasBooleanDiscriminator(def.options, discriminatorKey)
  ) {
    applyWidgetMeta({ widget: discriminatorWidget }, discUi)
  }

  if (discriminatorLabel) {
    discUi['ui:title'] = discriminatorLabel
  }

  if (discriminatorDescription) {
    discUi['ui:description'] = discriminatorDescription
  }

  if (optionLabels) {
    // One label per emitted enum entry, to stay aligned with `ui:enumNames`.
    const labels = def.options.flatMap((opt) =>
      discriminatorValues(opt, discriminatorKey).map(
        (value) => optionLabels[String(value)] ?? '',
      ),
    )
    if (labels.some(Boolean)) {
      discUi['ui:enumNames'] = labels
    }
  }

  if (Object.keys(discUi).length > 0) {
    uiSchema[discriminatorKey] = discUi
  }
}
