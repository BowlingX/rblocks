import type { RJSFSchema, UiSchema, ValidatorType } from '@rjsf/utils'

import { z } from 'zod'

import type { ComponentSchemaInput } from '#schema'
import type {
  ArrayFieldMeta,
  CMSFieldMetaWithControl,
  DiscriminatedUnionFieldMeta,
  UnionFieldMeta,
} from '#schema/types.js'

import {
  getFieldMeta,
  unwrapZodSchema,
  walkZodWrappers,
} from '#schema/schema-utils.js'

import { createZodRjsfValidator } from './validator/zod-rjsf-validator.js'

export interface ConvertedSchema {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
  validator: ValidatorType
}

export function componentSchemaToFormSchemaProps(
  schema: ComponentSchemaInput,
): ConvertedSchema {
  return createFormSchemaProps(schema.props)
}

export function createFormSchemaProps(props: z.ZodType) {
  const jsonSchema = z.toJSONSchema(props, {
    reused: 'ref',
    io: 'input',
  }) as RJSFSchema
  delete jsonSchema.$schema

  const defs = jsonSchema.$defs as Record<string, RJSFSchema> | undefined
  transformJsonSchema(props, jsonSchema, defs)

  const uiSchema = buildUiSchema(props, jsonSchema)
  const validator = createZodRjsfValidator(props)

  return { jsonSchema, uiSchema, validator }
}

function getRefTarget(
  node: RJSFSchema,
  defs: Record<string, RJSFSchema> | undefined,
): RJSFSchema {
  if (!node.$ref || !defs) return node
  const refKey = node.$ref.replace('#/$defs/', '')
  return defs[refKey] ?? node
}

function transformJsonSchema(
  zodSchema: z.ZodType,
  jsonNode: RJSFSchema,
  defs: Record<string, RJSFSchema> | undefined,
) {
  const unwrapped = unwrapZodSchema(zodSchema)
  const target = getRefTarget(jsonNode, defs)

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    transformDiscriminatedUnionJsonSchema(
      unwrapped as unknown as ZodDiscriminatedUnionLike,
      target,
      defs,
    )
    return
  }

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodType>
    for (const [key, fieldSchema] of Object.entries(shape)) {
      const propJson = target.properties?.[key]
      if (propJson && typeof propJson === 'object') {
        transformJsonSchema(fieldSchema, propJson as RJSFSchema, defs)
      }
    }
  }

  if ('element' in unwrapped && unwrapped.element) {
    const itemsJson = target.items
    if (itemsJson && typeof itemsJson === 'object') {
      transformJsonSchema(
        unwrapped.element as z.ZodType,
        itemsJson as RJSFSchema,
        defs,
      )
    }
  }
}

function transformDiscriminatedUnionJsonSchema(
  union: ZodDiscriminatedUnionLike,
  target: RJSFSchema,
  defs: Record<string, RJSFSchema> | undefined,
) {
  const { discriminator: discriminatorKey, options } = union._zod.def

  if (!target.oneOf || !Array.isArray(target.oneOf)) return

  type DiscriminatorShape = Record<
    string,
    z.ZodType & { _zod?: { def?: { values?: unknown[] } } }
  >

  const firstDiscField = (options[0]!.shape as DiscriminatorShape)[
    discriminatorKey
  ]
  const isBooleanDiscriminator =
    firstDiscField instanceof z.ZodLiteral &&
    typeof firstDiscField._zod?.def?.values?.[0] === 'boolean'

  const enumValues = options.map((opt) => {
    const shape = opt.shape as DiscriminatorShape
    return (shape[discriminatorKey]?._zod?.def?.values?.[0] ?? '') as
      | string
      | number
      | boolean
  })

  const branches = target.oneOf
  delete target.oneOf
  delete target.additionalProperties
  target.type = 'object'
  target.properties = {
    ...target.properties,
    // TODO: What other fields could we support?
    [discriminatorKey]: isBooleanDiscriminator
      ? { type: 'boolean' }
      : { enum: enumValues },
  }
  target.required = [discriminatorKey]
  target.dependencies = {
    [discriminatorKey]: { oneOf: branches },
  }

  for (let i = 0; i < options.length; i++) {
    const optionShape = options[i]!.shape as Record<string, z.ZodType>
    const resolved = getRefTarget(branches[i] as RJSFSchema, defs)

    for (const [key, fieldSchema] of Object.entries(optionShape)) {
      if (key === discriminatorKey) continue
      const propJson = resolved.properties?.[key]
      if (propJson && typeof propJson === 'object') {
        transformJsonSchema(fieldSchema, propJson as RJSFSchema, defs)
      }
    }
  }
}

function buildUiSchema(zodSchema: z.ZodType, jsonSchema?: RJSFSchema) {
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

  return uiSchema
}

export type EmptyValue =
  | { type: 'null' }
  | { type: 'undefined' }
  | { type: 'value'; value: unknown }

function getEmptyValue(schema: z.ZodType): EmptyValue | false {
  let isNullable = false
  let isOptional = false
  let defaultValue: unknown = undefined
  let hasDefault = false

  walkZodWrappers(schema, (current) => {
    if (current instanceof z.ZodNullable) isNullable = true
    else if (current instanceof z.ZodOptional) isOptional = true
    else if (current instanceof z.ZodDefault) {
      hasDefault = true
      defaultValue = (current as z.ZodDefault<z.ZodType>)._zod.def.defaultValue
    }
  })

  if (isNullable) return { type: 'null' }
  if (isOptional) return { type: 'undefined' }
  if (hasDefault) return { type: 'value', value: defaultValue }
  return false
}

function buildFieldUiSchema(zodField: z.ZodType, jsonSchema?: RJSFSchema) {
  const uiSchema: UiSchema = {}

  const emptyValue = getEmptyValue(zodField)
  if (emptyValue !== false) {
    uiSchema['ui:options'] = { emptyValue }
  }

  const unwrapped = unwrapZodSchema(zodField)
  const meta = getFieldMeta(zodField)

  if (unwrapped instanceof z.ZodArray) {
    const arrayMeta = meta as ArrayFieldMeta | undefined
    uiSchema['ui:options'] = {
      ...uiSchema['ui:options'],
      copyable: arrayMeta?.copyable ?? true,
    }
  }

  if (meta) {
    if ('placeholder' in meta && meta.placeholder) {
      uiSchema['ui:placeholder'] = meta.placeholder
    }

    if ('readonly' in meta && meta.readonly) {
      uiSchema['ui:readonly'] = true
    }

    if ('enumNames' in meta && meta.enumNames) {
      uiSchema['ui:enumNames'] = meta.enumNames as string[]
    }

    if ('autocomplete' in meta && meta.autocomplete) {
      uiSchema['ui:autocomplete'] = meta.autocomplete
    }

    const metaWithControl = meta as CMSFieldMetaWithControl
    if (metaWithControl.control) {
      uiSchema['ui:widget'] = 'CustomControlWidget'
      uiSchema['ui:options'] = {
        ...uiSchema['ui:options'],
        controlName: metaWithControl.control.name,
        controlOptions:
          (metaWithControl.control.options as Record<string, unknown>) ??
          undefined,
      }
      return uiSchema
    }

    if ('widget' in meta) {
      if (meta.widget === 'color') {
        uiSchema['ui:widget'] = 'ColorWidget'

        const options: UiSchema['ui:options'] = {
          ...uiSchema['ui:options'],
        }

        if ('presets' in meta && meta.presets) {
          options['presets'] = meta.presets
        }
        if ('presetsOnly' in meta && meta.presetsOnly === false) {
          options['presetsOnly'] = false
        }
        if ('format' in meta && meta.format) {
          options['format'] = meta.format
        }

        if (Object.keys(options).length > 0) {
          uiSchema['ui:options'] = options
        }
      } else if (meta.widget === 'password') {
        uiSchema['ui:widget'] = 'password'
      } else if (meta.widget === 'combobox') {
        uiSchema['ui:widget'] = 'ComboboxWidget'
      } else if (meta.widget === 'radio') {
        uiSchema['ui:widget'] = 'RadioWidget'
      } else if (meta.widget === 'external') {
        uiSchema['ui:options'] = {
          ...uiSchema['ui:options'],
          external: true,
        }

        const innerField =
          zodField instanceof z.ZodLazy
            ? (zodField.unwrap() as z.ZodType)
            : zodField

        const innerUi = buildFieldUiSchema(innerField, jsonSchema)
        Object.assign(uiSchema, innerUi, {
          'ui:options': {
            ...innerUi['ui:options'],
            ...uiSchema['ui:options'],
          },
        })

        const unwrappedField = unwrapZodSchema(innerField)
        if ('shape' in unwrappedField && unwrappedField.shape) {
          uiSchema['ui:field'] = 'ExternalField'
        }

        return uiSchema
      } else if (meta.widget === 'datetime') {
        uiSchema['ui:widget'] = 'DatetimeWidget'
        return uiSchema
      } else if (meta.widget === 'date') {
        uiSchema['ui:widget'] = 'DateWidget'
        return uiSchema
      } else if (meta.widget === 'richtext') {
        uiSchema['ui:field'] = 'RichTextField'

        const options: UiSchema['ui:options'] = {
          ...uiSchema['ui:options'],
        }

        if ('nodeClasses' in meta && meta.nodeClasses) {
          options['nodeClasses'] = meta.nodeClasses
        }
        if ('singleBlock' in meta && meta.singleBlock) {
          options['singleBlock'] = meta.singleBlock
        }
        if ('features' in meta && meta.features) {
          options['features'] = meta.features
        }

        if (Object.keys(options).length > 0) {
          uiSchema['ui:options'] = options
        }

        return uiSchema
      }
    }
  }

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    buildDiscriminatedUnionUiSchema(
      unwrapped as unknown as ZodDiscriminatedUnionLike,
      meta,
      uiSchema,
    )
    return uiSchema
  }

  if (unwrapped instanceof z.ZodUnion) {
    const unionMeta = meta as UnionFieldMeta | undefined
    const def = (
      unwrapped as unknown as { _zod: { def: { options: z.ZodType[] } } }
    )._zod.def
    const optionSchemas = (jsonSchema?.anyOf ?? []) as RJSFSchema[]

    const optionUiSchemas = def.options.map((opt, i) => {
      const optUi = buildFieldUiSchema(opt, optionSchemas[i])
      if (unionMeta?.optionLabels?.[i]) {
        optUi['ui:title'] = unionMeta.optionLabels[i]
      }
      return optUi
    })

    if (optionUiSchemas.some((ui) => Object.keys(ui).length > 0)) {
      uiSchema['anyOf'] = optionUiSchemas
    }
    return uiSchema
  }

  if ('element' in unwrapped && unwrapped.element) {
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
  }

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodType>

    for (const [key, fieldSchema] of Object.entries(shape)) {
      const fieldUi = buildFieldUiSchema(fieldSchema)
      if (Object.keys(fieldUi).length > 0) {
        uiSchema[key] = fieldUi
      }
    }
  }

  return uiSchema
}

function buildDiscriminatedUnionUiSchema(
  union: ZodDiscriminatedUnionLike,
  meta: ReturnType<typeof getFieldMeta>,
  uiSchema: UiSchema,
) {
  const def = union._zod.def
  const discriminatorKey = def.discriminator

  const unionMeta = meta as DiscriminatedUnionFieldMeta | undefined

  if (unionMeta?.discriminatorLabel || unionMeta?.optionLabels) {
    const discUi: UiSchema = { ...uiSchema[discriminatorKey] }

    if (unionMeta.discriminatorLabel) {
      discUi['ui:title'] = unionMeta.discriminatorLabel
    }

    if (unionMeta.optionLabels) {
      const labels = def.options.map((opt) => {
        const shape = opt.shape as Record<
          string,
          z.ZodType & { _zod?: { def?: { values?: unknown[] } } }
        >
        const discField = shape[discriminatorKey]
        return (
          unionMeta.optionLabels?.[String(discField?._zod?.def?.values?.[0])] ??
          ''
        )
      })
      if (labels.some(Boolean)) {
        discUi['ui:enumNames'] = labels
      }
    }

    uiSchema[discriminatorKey] = discUi
  }

  for (let i = 0; i < def.options.length; i++) {
    const option = def.options[i]!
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

interface ZodDiscriminatedUnionLike {
  _zod: {
    def: {
      discriminator: string
      options: z.ZodObject<z.ZodRawShape>[]
    }
  }
}
