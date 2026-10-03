import * as Y from 'yjs'
import * as z from 'zod'

import type { DefaultSlotChild } from '#schema'

import { resolveStructuralDefaults } from '#schema/meta'

import type { SlotRules } from './slot-rules.js'
import type { SchemaRegistry } from './types.js'

import {
  type NodeTree,
  type NodeValues,
  createComponentNodeMap,
  createSlotNodeMap,
} from './node-map.js'
import { populatePropsFromSchema } from './populate-props.js'

export type ValidateNodePropsResult =
  | {
      success: true
      mergedProps: Record<string, unknown>
      shape: Record<string, z.ZodType>
      parsedProps: Record<string, unknown>
    }
  | { success: false; message: string }

/**
 * Merges a component's defaults into `providedProps` and validates against
 * its schema, exactly as node creation does. Returns a result rather than
 * throwing so a caller validating a batch can report every failure at once.
 */
export function validateNodeProps(
  schema: SchemaRegistry[string],
  type: string,
  providedProps: Record<string, unknown>,
): ValidateNodePropsResult {
  const mergedProps = {
    ...schema.defaultValues?.(),
    ...providedProps,
  }
  const shape = schema.props.shape as Record<string, z.ZodType>
  resolveStructuralDefaults(shape, mergedProps)
  const result = schema.props.safeParse(mergedProps)
  if (!result.success) {
    return {
      success: false,
      message: `Invalid props for "${type}":\n\n${z.prettifyError(result.error)}`,
    }
  }
  return {
    success: true,
    mergedProps,
    shape,
    parsedProps: result.data as Record<string, unknown>,
  }
}

function parseNodeProps(
  schema: SchemaRegistry[string],
  type: string,
  providedProps: Record<string, unknown>,
) {
  const result = validateNodeProps(schema, type, providedProps)
  if (!result.success) throw new Error(result.message)
  return result
}

export function createNodeFactory(deps: {
  tree: NodeTree
  values: NodeValues
  registry: SchemaRegistry
  slotRules: SlotRules
}) {
  const { tree, values, registry, slotRules } = deps

  function getSchema(type: string) {
    const schema = registry[type]
    if (!schema) throw new Error(`Unknown component type: ${type}`)
    return schema
  }

  function addNodeInternal(
    parentId: string,
    type: string,
    providedProps: Record<string, unknown>,
    defaultSlotsOverride?: Record<string, DefaultSlotChild[]>,
  ): string {
    const schema = getSchema(type)
    const nodeId = tree.generateNodeKey()

    slotRules.validateAllowedType(parentId, type)

    const { mergedProps, shape, parsedProps } = parseNodeProps(
      schema,
      type,
      providedProps,
    )

    tree.createNode(parentId, nodeId, null)

    const propsMap = new Y.Map<unknown>()
    values.set(nodeId, createComponentNodeMap(type, propsMap))

    populatePropsFromSchema(propsMap, mergedProps, parsedProps, shape)

    if (schema.slots) {
      const effectiveDefaults = defaultSlotsOverride ?? schema.defaultSlots

      for (const slotName of Object.keys(schema.slots)) {
        const slotId = `${nodeId}:${slotName}`
        tree.createNode(nodeId, slotId, null)

        values.set(slotId, createSlotNodeMap(slotName))

        const defaultChildren = effectiveDefaults?.[slotName]
        if (defaultChildren) {
          for (const child of defaultChildren) {
            addNodeInternal(
              slotId,
              child.type,
              (child.props ?? {}) as Record<string, unknown>,
              child.defaultSlots as
                | Record<string, DefaultSlotChild[]>
                | undefined,
            )
          }
        }
      }
    }

    return nodeId
  }

  return { addNodeInternal }
}
