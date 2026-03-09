import type { CustomValidator, RJSFSchema, UiSchema } from '@rjsf/utils'
import { z } from 'zod'
import type { ComponentSchemaInput } from '../../../schema/component'
import { getFieldMeta, unwrapZodSchema } from '../../../schema/schema-utils'
import type {
  ArrayFieldMeta,
  CMSFieldMetaWithControl,
  DiscriminatedUnionFieldMeta,
  UnionFieldMeta,
} from '../../../schema/types'
import { createZodValidator } from './validator/zod-validator'

export interface ConvertedSchema {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
  validate: CustomValidator
}

export function componentSchemaToJsonSchema(
  schema: ComponentSchemaInput,
): ConvertedSchema {
  const jsonSchema = z.toJSONSchema(schema.props, {
    reused: 'ref',
    io: 'input',
  }) as RJSFSchema
  delete jsonSchema.$schema

  transformUnions(jsonSchema)

  const uiSchema = buildUiSchema(schema.props, jsonSchema)
  const validate = createZodValidator(schema.props)

  return { jsonSchema, uiSchema, validate }
}

function detectDiscriminator(oneOf: RJSFSchema[]) {
  if (oneOf.length < 2) return null

  const firstProps = oneOf[0]?.properties
  if (!firstProps) return null

  for (const key of Object.keys(firstProps)) {
    const prop = firstProps[key]
    if (typeof prop !== 'object' || !('const' in prop)) continue

    const allHaveConst = oneOf.every((option) => {
      const p = option.properties?.[key]
      return p && typeof p === 'object' && 'const' in p
    })

    if (allHaveConst) return key
  }

  return null
}

function transformUnions(schema: RJSFSchema) {
  if (!schema || typeof schema !== 'object') return

  if (schema.properties) {
    for (const value of Object.values(schema.properties)) {
      if (typeof value === 'object') {
        transformUnions(value as RJSFSchema)
      }
    }
  }

  if (schema.items && typeof schema.items === 'object') {
    transformUnions(schema.items as RJSFSchema)
  }

  for (const key of ['anyOf', 'oneOf'] as const) {
    if (schema[key] && Array.isArray(schema[key])) {
      for (const option of schema[key] as RJSFSchema[]) {
        transformUnions(option)
      }
    }
  }

  if (schema.oneOf && Array.isArray(schema.oneOf)) {
    const oneOf = schema.oneOf as RJSFSchema[]
    const discriminatorKey = detectDiscriminator(oneOf)

    if (discriminatorKey) {
      const enumValues = oneOf.map((opt) => {
        const prop = opt.properties?.[discriminatorKey]
        return prop && typeof prop === 'object' && 'const' in prop
          ? (prop.const as string)
          : ''
      })

      const dependencyOptions = oneOf.map((opt) => {
        const { [discriminatorKey]: _disc, ...restProps } = opt.properties ?? {}
        const requiredFields = (opt.required ?? []).filter(
          (r: string) => r !== discriminatorKey,
        )

        const discValue =
          _disc && typeof _disc === 'object' && 'const' in _disc
            ? (_disc.const as string)
            : ''

        const branch: RJSFSchema = {
          properties: {
            [discriminatorKey]: { enum: [discValue] as string[] },
            ...restProps,
          },
        }

        if (requiredFields.length > 0) {
          branch.required = requiredFields
        }

        return branch
      })

      delete schema.oneOf
      delete schema.additionalProperties
      schema.type = 'object'
      schema.properties = {
        ...schema.properties,
        [discriminatorKey]: { type: 'string', enum: enumValues },
      }
      schema.required = [discriminatorKey]
      schema.dependencies = {
        [discriminatorKey]: { oneOf: dependencyOptions },
      }

      for (const opt of dependencyOptions) {
        if (opt.properties) {
          for (const value of Object.values(opt.properties)) {
            if (typeof value === 'object') {
              transformUnions(value as RJSFSchema)
            }
          }
        }
      }
    }
  }
}

function buildUiSchema(zodSchema: z.ZodTypeAny, jsonSchema?: RJSFSchema) {
  const uiSchema: UiSchema = {}

  const unwrapped = unwrapZodSchema(zodSchema)

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>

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

function getEmptyValue(schema: z.ZodTypeAny): null | undefined | false {
  let current: z.ZodTypeAny = schema
  const visited = new Set<z.ZodTypeAny>()
  let isNullable = false
  let isOptional = false

  while (current && !visited.has(current)) {
    visited.add(current)
    if (current instanceof z.ZodNullable) {
      isNullable = true
      current = current.unwrap() as z.ZodTypeAny
    } else if (current instanceof z.ZodOptional) {
      isOptional = true
      current = current.unwrap() as z.ZodTypeAny
    } else if (
      current instanceof z.ZodDefault ||
      current instanceof z.ZodLazy ||
      current instanceof z.ZodCatch ||
      current instanceof z.ZodReadonly
    ) {
      current = current.unwrap() as z.ZodTypeAny
    } else {
      break
    }
  }

  if (isNullable) return null
  if (isOptional) return undefined
  return false
}

function buildFieldUiSchema(zodField: z.ZodTypeAny, jsonSchema?: RJSFSchema) {
  const uiSchema: UiSchema = {}

  const emptyValue = getEmptyValue(zodField)
  if (emptyValue !== false) {
    uiSchema['ui:options'] = { emptyValue }
  }

  const meta = getFieldMeta(zodField)

  if (meta) {
    if (meta.label) {
      uiSchema['ui:title'] = meta.label
    }

    if (meta.description) {
      uiSchema['ui:description'] = meta.description
    }

    if (meta.placeholder) {
      uiSchema['ui:placeholder'] = meta.placeholder
    }

    if ('enumNames' in meta && meta.enumNames) {
      uiSchema['ui:enumNames'] = meta.enumNames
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

        const options: UiSchema['ui:options'] = {}

        if ('presets' in meta && meta.presets) {
          options.presets = meta.presets
        }
        if ('presetsOnly' in meta && meta.presetsOnly === false) {
          options.presetsOnly = false
        }
        if ('format' in meta && meta.format) {
          options.format = meta.format
        }

        if (Object.keys(options).length > 0) {
          uiSchema['ui:options'] = options
        }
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
            ? (zodField.unwrap() as z.ZodTypeAny)
            : zodField
        const unwrappedField = unwrapZodSchema(innerField)
        if ('shape' in unwrappedField && unwrappedField.shape) {
          uiSchema['ui:field'] = 'ExternalField'
          const shape = unwrappedField.shape as Record<string, z.ZodTypeAny>
          for (const [key, fieldSchema] of Object.entries(shape)) {
            const fieldUi = buildFieldUiSchema(fieldSchema)
            if (Object.keys(fieldUi).length > 0) {
              uiSchema[key] = fieldUi
            }
          }
          return uiSchema
        }

        const innerUi = buildFieldUiSchema(innerField, jsonSchema)
        Object.assign(uiSchema, innerUi, {
          'ui:options': {
            ...innerUi['ui:options'],
            ...uiSchema['ui:options'],
          },
        })
        return uiSchema
      } else if (meta.widget === 'richtext') {
        uiSchema['ui:field'] = 'RichTextField'

        const options: UiSchema['ui:options'] = {}

        if ('nodeClasses' in meta && meta.nodeClasses) {
          options.nodeClasses = meta.nodeClasses
        }
        if ('singleBlock' in meta && meta.singleBlock) {
          options.singleBlock = meta.singleBlock
        }
        if ('toolbar' in meta && meta.toolbar) {
          options.toolbar = meta.toolbar
        }

        if (Object.keys(options).length > 0) {
          uiSchema['ui:options'] = options
        }

        return uiSchema
      }
    }
  }

  const unwrapped = unwrapZodSchema(zodField)

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    buildDiscriminatedUnionUiSchema(
      unwrapped as unknown as ZodDiscriminatedUnionLike,
      meta,
      uiSchema,
      jsonSchema,
    )
    return uiSchema
  }

  if (unwrapped instanceof z.ZodUnion) {
    const unionMeta = meta as UnionFieldMeta | undefined
    const def = (
      unwrapped as unknown as { _zod: { def: { options: z.ZodTypeAny[] } } }
    )._zod.def
    const anyOfKey = jsonSchema?.anyOf ? 'anyOf' : 'oneOf'
    const optionSchemas = (jsonSchema?.[anyOfKey] ?? []) as RJSFSchema[]

    const optionUiSchemas = def.options.map((opt, i) => {
      const optUi = buildFieldUiSchema(opt, optionSchemas[i])
      if (unionMeta?.optionLabels?.[i]) {
        optUi['ui:title'] = unionMeta.optionLabels[i]
      }
      return optUi
    })

    if (optionUiSchemas.some((ui) => Object.keys(ui).length > 0)) {
      uiSchema[anyOfKey] = optionUiSchemas
    }
    return uiSchema
  }

  if ('element' in unwrapped && unwrapped.element) {
    const itemsJsonSchema = jsonSchema?.items as RJSFSchema | undefined
    const itemsUi = buildFieldUiSchema(
      unwrapped.element as z.ZodTypeAny,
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
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>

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
  jsonSchema?: RJSFSchema,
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
          z.ZodTypeAny & { _zod?: { def?: { values?: unknown[] } } }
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

  const dep = jsonSchema?.dependencies?.[discriminatorKey]
  const dependencyBranches = (
    dep && typeof dep === 'object' && 'oneOf' in dep ? dep.oneOf : undefined
  ) as RJSFSchema[] | undefined

  for (let i = 0; i < def.options.length; i++) {
    const option = def.options[i]
    const branch = dependencyBranches?.[i]
    const shape = option.shape as Record<string, z.ZodTypeAny>

    for (const [key, fieldSchema] of Object.entries(shape)) {
      if (key === discriminatorKey) continue

      const fieldMeta = getFieldMeta(fieldSchema)
      if (fieldMeta?.label && branch?.properties?.[key]) {
        const prop = branch.properties[key]
        if (typeof prop === 'object') {
          ;(prop as RJSFSchema).title = fieldMeta.label
        }
      }

      const fieldUi = buildFieldUiSchema(fieldSchema)
      delete fieldUi['ui:title']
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
