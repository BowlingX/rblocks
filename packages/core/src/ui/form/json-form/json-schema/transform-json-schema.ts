import type { RJSFSchema } from '@rjsf/utils'

import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

import { hasCustomControl } from '#schema/field-meta.js'
import { unwrapZodSchema } from '#schema/unwrap.js'

import {
  discriminatorValues,
  hasBooleanDiscriminator,
  type ZodDiscriminatedUnionLike,
} from './discriminated-union.js'
import { intersectionSchemas } from './intersection.js'

type Defs = Record<string, RJSFSchema> | undefined

export function transformJsonSchema(
  zodSchema: z.ZodType,
  jsonNode: RJSFSchema,
  defs: Defs,
) {
  // A custom control owns its whole value. Returning before `getRefTarget`
  // also keeps a shared `$defs` entry from being rewritten in place.
  if (hasCustomControl(zodSchema)) return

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

  transformShape(unwrapped, target, defs)
  transformIntersection(unwrapped, target, defs)
  transformElement(unwrapped, target, defs)
}

function asSchema(node: unknown) {
  return isPlainObject(node) ? (node as RJSFSchema) : undefined
}

function transformShape(unwrapped: z.ZodType, target: RJSFSchema, defs: Defs) {
  if (!('shape' in unwrapped) || !unwrapped.shape) return
  const shape = unwrapped.shape as Record<string, z.ZodType>
  for (const [key, fieldSchema] of Object.entries(shape)) {
    const propJson = asSchema(target.properties?.[key])
    if (propJson) transformJsonSchema(fieldSchema, propJson, defs)
  }
}

function transformIntersection(
  unwrapped: z.ZodType,
  target: RJSFSchema,
  defs: Defs,
) {
  for (const [side, sideJson] of intersectionSchemas(unwrapped, target)) {
    if (sideJson) transformJsonSchema(side, sideJson, defs)
  }
}

function transformElement(
  unwrapped: z.ZodType,
  target: RJSFSchema,
  defs: Defs,
) {
  if (!('element' in unwrapped) || !unwrapped.element) return
  const itemsJson = asSchema(target.items)
  if (itemsJson) {
    transformJsonSchema(unwrapped.element as z.ZodType, itemsJson, defs)
  }
}

function getRefTarget(node: RJSFSchema, defs: Defs) {
  if (!node.$ref || !defs) return node
  const refKey = node.$ref.replace('#/$defs/', '')
  return defs[refKey] ?? node
}

function transformDiscriminatedUnionJsonSchema(
  union: ZodDiscriminatedUnionLike,
  target: RJSFSchema,
  defs: Defs,
) {
  const { discriminator: discriminatorKey, options } = union._zod.def

  if (!target.oneOf || !Array.isArray(target.oneOf)) return

  const isBooleanDiscriminator = hasBooleanDiscriminator(
    options,
    discriminatorKey,
  )

  const enumValues = options.flatMap(
    (opt) =>
      discriminatorValues(opt, discriminatorKey) as (
        | string
        | number
        | boolean
      )[],
  )

  const branches = target.oneOf
  const unionDefault: unknown = target.default
  delete target.oneOf
  delete target.additionalProperties
  delete target.default
  target.type = 'object'
  target.properties = {
    ...target.properties,
    // TODO: What other fields could we support?
    [discriminatorKey]: {
      ...(isBooleanDiscriminator ? { type: 'boolean' } : { enum: enumValues }),
      ...(isPlainObject(unionDefault) && {
        default: unionDefault[discriminatorKey],
      }),
    },
  }
  target.required = [discriminatorKey]
  target.dependencies = {
    [discriminatorKey]: { oneOf: branches },
  }

  transformUnionBranches(options, branches, defs)
}

function transformUnionBranches(
  options: ZodDiscriminatedUnionLike['_zod']['def']['options'],
  branches: unknown[],
  defs: Defs,
) {
  for (const [index, option] of options.entries()) {
    transformShape(
      option,
      getRefTarget(branches[index] as RJSFSchema, defs),
      defs,
    )
  }
}
