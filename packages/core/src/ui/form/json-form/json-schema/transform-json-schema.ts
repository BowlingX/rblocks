import type { RJSFSchema } from '@rjsf/utils'

import { z } from 'zod'

import type { CMSFieldMetaWithControl } from '#schema/types.js'

import { getFieldMeta, unwrapZodSchema } from '#schema/schema-utils.js'

import {
  discriminatorField,
  discriminatorValues,
  type ZodDiscriminatedUnionLike,
} from './discriminated-union.js'

export function transformJsonSchema(
  zodSchema: z.ZodType,
  jsonNode: RJSFSchema,
  defs: Record<string, RJSFSchema> | undefined,
) {
  // A custom control owns its whole value. Returning before `getRefTarget`
  // also keeps a shared `$defs` entry from being rewritten in place.
  if ((getFieldMeta(zodSchema) as CMSFieldMetaWithControl | undefined)?.control)
    return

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

function getRefTarget(
  node: RJSFSchema,
  defs: Record<string, RJSFSchema> | undefined,
) {
  if (!node.$ref || !defs) return node
  const refKey = node.$ref.replace('#/$defs/', '')
  return defs[refKey] ?? node
}

function transformDiscriminatedUnionJsonSchema(
  union: ZodDiscriminatedUnionLike,
  target: RJSFSchema,
  defs: Record<string, RJSFSchema> | undefined,
) {
  const { discriminator: discriminatorKey, options } = union._zod.def

  if (!target.oneOf || !Array.isArray(target.oneOf)) return

  const firstDiscField = discriminatorField(options[0]!, discriminatorKey)
  const isBooleanDiscriminator =
    firstDiscField instanceof z.ZodLiteral &&
    typeof firstDiscField._zod?.def?.values?.[0] === 'boolean'

  const enumValues = options.flatMap(
    (opt) =>
      discriminatorValues(opt, discriminatorKey) as (
        | string
        | number
        | boolean
      )[],
  )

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

  transformUnionBranches(options, branches, discriminatorKey, defs)
}

function transformUnionBranches(
  options: ZodDiscriminatedUnionLike['_zod']['def']['options'],
  branches: unknown[],
  discriminatorKey: string,
  defs: Record<string, RJSFSchema> | undefined,
) {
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
