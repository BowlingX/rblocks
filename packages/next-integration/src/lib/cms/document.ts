import * as Y from 'yjs'
import type { z } from 'zod'

import { YTreeOptimized } from '@/lib/yjs/ytree-optimized'
import { createYMapProxy, type ProxyConfig } from '@/lib/yjs/proxy'
import { cms, ComponentSchemaInput } from '@/lib/schema/cms'

/** A registry mapping component type names to their schemas */
export type SchemaRegistry = Record<string, ComponentSchemaInput>

/** Extract props type from a schema */
type SchemaProps<T extends ComponentSchemaInput> = z.infer<T['props']>

/** Extract props type for a component type from the registry */
type PropsForType<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = SchemaProps<TRegistry[TType]>

export interface NodeData<TType extends string = string> {
  type: TType | '$slot'
  props: Record<string, unknown>
  slotName?: string
}

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc
  registry: TRegistry
}

// =============================================================================
// Helper: Initialize props using schema field handlers
// =============================================================================

function initializePropsFromSchema(
  schema: ComponentSchemaInput,
  providedProps: Record<string, unknown>,
): Y.Map<unknown> {
  const propsMap = new Y.Map<unknown>()
  const shape = schema.props.shape
  const explicitDefaults = schema.defaultValues?.() ?? {}

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const zodField = fieldSchema as z.ZodTypeAny
    const meta = cms.get(zodField)

    if (key in providedProps) {
      propsMap.set(key, providedProps[key])
    } else if (key in explicitDefaults) {
      propsMap.set(key, explicitDefaults[key])
    } else if (meta?.yjs) {
      propsMap.set(key, meta.yjs.init())
    }
  }

  for (const [key, value] of Object.entries(providedProps)) {
    if (!propsMap.has(key)) {
      propsMap.set(key, value)
    }
  }

  return propsMap
}

// =============================================================================
// Document Factory
// =============================================================================

export function createPageDocument<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const { ydoc, registry } = config

  type ComponentType = keyof TRegistry & string

  const structure = ydoc.getMap<Y.Map<string>>('structure')
  const values = ydoc.getMap<Y.Map<unknown> | null>('values')
  const tree = new YTreeOptimized(structure, values)

  const proxyConfig: ProxyConfig = { doc: ydoc }

  function getSchema(type: ComponentType): ComponentSchemaInput {
    const schema = registry[type]
    if (!schema) throw new Error(`Unknown component type: ${type}`)
    return schema
  }

  return {
    tree,
    ydoc,
    registry,

    getNode(nodeId: string): NodeData<ComponentType> | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const type = nodeMap.get('type') as NodeData<ComponentType>['type']
      const propsMap = nodeMap.get('props') as Y.Map<unknown> | undefined

      return {
        type,
        props: propsMap ? createYMapProxy(propsMap, proxyConfig) : {},
        slotName: nodeMap.get('slotName') as string | undefined,
      }
    },

    getChildren(nodeId: string): string[] {
      return tree.getNodeChildrenFromKey(nodeId)
    },

    getNodeProps<T extends Record<string, unknown>>(nodeId: string): T | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const propsMap = nodeMap.get('props') as Y.Map<unknown> | undefined
      if (!propsMap) return null

      return createYMapProxy<T>(propsMap, proxyConfig)
    },

    /**
     * Add a new node with strongly-typed props based on component type.
     */
    addNode<TType extends ComponentType>(
      parentId: string,
      type: TType,
      props?: Partial<PropsForType<TRegistry, TType>>,
    ): string {
      const schema = getSchema(type)
      const nodeId = tree.generateNodeKey()

      ydoc.transact(() => {
        tree.createNode(parentId, nodeId, null)

        const nodeMap = new Y.Map<unknown>()
        nodeMap.set('type', type)
        nodeMap.set(
          'props',
          initializePropsFromSchema(
            schema,
            (props ?? {}) as Record<string, unknown>,
          ),
        )

        values.set(nodeId, nodeMap)

        if (schema.slots) {
          for (const slotName of Object.keys(schema.slots)) {
            const slotId = `${nodeId}:${slotName}`
            tree.createNode(nodeId, slotId, null)

            const slotMap = new Y.Map<unknown>()
            slotMap.set('type', '$slot')
            slotMap.set('slotName', slotName)
            slotMap.set('ownerNodeId', nodeId)
            slotMap.set('props', new Y.Map())

            values.set(slotId, slotMap)
          }
        }
      })

      return nodeId
    },

    getRichTextFragment(
      nodeId: string,
      fieldPath: string,
    ): Y.XmlFragment | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const propsMap = nodeMap.get('props') as Y.Map<unknown>
      if (!propsMap) return null

      const parts = fieldPath.split('.')
      let current: unknown = propsMap

      for (const part of parts) {
        if (current instanceof Y.Map) {
          current = current.get(part)
        } else {
          return null
        }
      }

      return current instanceof Y.XmlFragment ? current : null
    },

    updateNode<TType extends ComponentType>(
      nodeId: string,
      props: Partial<PropsForType<TRegistry, TType>>,
    ) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return

      const propsMap = nodeMap.get('props') as Y.Map<unknown>
      if (!propsMap) return

      ydoc.transact(() => {
        for (const [key, value] of Object.entries(props)) {
          propsMap.set(key, value)
        }
      })
    },

    moveNode(nodeId: string, targetParentId: string, index?: number) {
      ydoc.transact(() => {
        const currentParent = tree.getNodeParentFromKey(nodeId)

        if (currentParent !== targetParentId) {
          tree.moveChildToParent(nodeId, targetParentId)
        }

        if (index !== undefined) {
          const siblings = tree.getNodeChildrenFromKey(targetParentId)
          const otherSiblings = siblings.filter((id) => id !== nodeId)

          if (index === 0 || otherSiblings.length === 0) {
            tree.setNodeOrderToStart(nodeId)
          } else if (index >= otherSiblings.length) {
            tree.setNodeOrderToEnd(nodeId)
          } else {
            tree.setNodeAfter(nodeId, otherSiblings[index - 1])
          }
        }
      })
    },

    deleteNode(nodeId: string) {
      ydoc.transact(() => {
        const descendants = tree.getAllDescendants(nodeId)
        for (const id of [nodeId, ...descendants]) {
          values.delete(id)
        }
        tree.deleteNodeAndDescendants(nodeId)
      })
    },
  }
}

export type PageDocument<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocument<TRegistry>
>
