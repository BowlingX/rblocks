import { ySyncPluginKey } from '@tiptap/y-tiptap'
import * as Y from 'yjs'
import { z } from 'zod'
import {
  type CMSFieldMeta,
  type ComponentSchemaInput,
  type DefaultSlotChild,
  type ExternalFieldDescriptor,
  getFieldMeta,
  getFieldMetaAtPath,
  resolveStructuralDefaults,
} from '#schema'
import {
  type ConversionContext,
  createYMapProxy,
  type ProxyConfig,
  processPendingFragments,
  toYjs,
  type YMapProxy,
  Ytree,
} from '#yjs'

/** A registry mapping component type names to their schemas */
export type SchemaRegistry = Record<
  string,
  ComponentSchemaInput & {
    externalFields: ExternalFieldDescriptor[]
  }
>

/** Extract output props type from a schema */
type SchemaProps<T extends ComponentSchemaInput> = z.infer<T['props']>

/** Extract input props type from a schema */
type SchemaInputProps<T extends ComponentSchemaInput> = z.input<T['props']>

type AnyPropsOf<TRegistry extends SchemaRegistry> = {
  [K in keyof TRegistry]: SchemaProps<TRegistry[K]>
}[keyof TRegistry]

/** Extract input props type for a component type from the registry */
type InputPropsForType<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = SchemaInputProps<TRegistry[TType]>

/** Extract output props type for a component type from the registry */
type PropsForType<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = SchemaProps<TRegistry[TType]>

export interface NodeData<TType extends string = string> {
  type: TType | '$slot'
  props: YMapProxy<Record<string, unknown>> | null
  slotName?: string
}

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc
  registry: TRegistry
}

/**
 * Populates an integrated Y.Map with props from schema.
 * The propsMap must already be integrated into a Y.Doc before calling this.
 * Uses toYjs from the proxy which handles ProseMirror JSON to XmlFragment conversion.
 */
function populatePropsFromSchema(
  propsMap: Y.Map<unknown>,
  intentionalProps: Record<string, unknown>,
  parsedProps: Record<string, unknown>,
  shape: Record<string, z.ZodType>,
): void {
  const processedKeys = new Set<string>()
  const ctx: ConversionContext = { pendingFragments: [] }

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const meta = getFieldMeta(fieldSchema)
    processedKeys.add(key)

    if (meta?.yjs && key in intentionalProps) {
      propsMap.set(key, toYjs(intentionalProps[key], ctx))
    } else if (meta?.yjs) {
      propsMap.set(key, meta.yjs.init())
    } else if (key in parsedProps) {
      propsMap.set(key, toYjs(parsedProps[key], ctx))
    }
  }

  for (const [key, value] of Object.entries(intentionalProps)) {
    if (!processedKeys.has(key)) {
      propsMap.set(key, toYjs(value, ctx))
    }
  }

  processPendingFragments(ctx)
}

export function createPageDocument<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const { ydoc, registry } = config

  type ComponentType = keyof TRegistry & string

  const structure = ydoc.getMap<Y.Map<string>>('structure')
  const values = ydoc.getMap<Y.Map<unknown> | null>('values')
  const tree = new Ytree(structure, values)

  const proxyConfig: ProxyConfig = { doc: ydoc }

  function getSchema(type: ComponentType): ComponentSchemaInput {
    const schema = registry[type]
    if (!schema) throw new Error(`Unknown component type: ${type}`)
    return schema
  }

  function validateAllowedType(parentId: string, childType: string) {
    const parentNode = values.get(parentId)
    if (!parentNode) return
    const parentType = parentNode.get('type') as string
    if (parentType !== '$slot') return

    const parentSlotName = parentNode.get('slotName') as string | undefined
    if (!parentSlotName) return

    const ownerNodeId = parentId.split(':').slice(0, -1).join(':')
    const ownerNode = values.get(ownerNodeId)
    if (!ownerNode) return

    const ownerType = ownerNode.get('type') as string
    const ownerSchema = registry[ownerType]
    if (!ownerSchema?.slots) return

    const slotDef = ownerSchema.slots[parentSlotName]
    if (!slotDef?.allowedTypes || slotDef.allowedTypes.length === 0) return

    const allowed = slotDef.allowedTypes.map((s) => s.type)
    if (!allowed.includes(childType)) {
      throw new Error(
        `Type "${childType}" is not allowed in slot "${parentSlotName}" of "${ownerType}". Allowed types: ${allowed.join(', ')}`,
      )
    }
  }

  function addNodeInternal(
    parentId: string,
    type: ComponentType,
    providedProps: Record<string, unknown>,
    defaultSlotsOverride?: Record<string, DefaultSlotChild[]>,
  ): string {
    const schema = getSchema(type)
    const nodeId = tree.generateNodeKey()

    validateAllowedType(parentId, type)

    const mergedProps = {
      ...schema.defaultValues?.(),
      ...providedProps,
    }
    const shape = schema.props.shape as Record<string, z.ZodType>
    resolveStructuralDefaults(shape, mergedProps)
    const result = schema.props.safeParse(mergedProps)
    if (!result.success) {
      throw new Error(
        `Invalid props for "${type}":\n\n${z.prettifyError(result.error)}`,
      )
    }
    const parsedProps = result.data as Record<string, unknown>

    tree.createNode(parentId, nodeId, null)

    const propsMap = new Y.Map<unknown>()
    const nodeMap = new Y.Map<unknown>([
      ['type', type],
      ['props', propsMap],
    ])

    values.set(nodeId, nodeMap)

    populatePropsFromSchema(propsMap, mergedProps, parsedProps, shape)

    if (schema.slots) {
      const effectiveDefaults = defaultSlotsOverride ?? schema.defaultSlots

      for (const slotName of Object.keys(schema.slots)) {
        const slotId = `${nodeId}:${slotName}`
        tree.createNode(nodeId, slotId, null)

        const slotMap = new Y.Map<unknown>([
          ['type', '$slot'],
          ['slotName', slotName],
          ['props', new Y.Map()],
        ])

        values.set(slotId, slotMap)

        const defaultChildren = effectiveDefaults?.[slotName]
        if (defaultChildren) {
          for (const child of defaultChildren) {
            addNodeInternal(
              slotId,
              child.type as ComponentType,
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

  function moveNode(nodeId: string, targetParentId: string, index?: number) {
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
          const afterNode = otherSiblings[index - 1]
          if (afterNode) tree.setNodeAfter(nodeId, afterNode)
        }
        return
      }
      // move to end if no index specified
      tree.setNodeOrderToEnd(nodeId)
    })
  }

  const undoManager = new Y.UndoManager([structure, values], {
    captureTimeout: 500,
    trackedOrigins: new Set([null, ySyncPluginKey]),
  })

  return {
    tree,
    ydoc,
    registry,
    undoManager,

    getNodeType(nodeId: string): (ComponentType | '$slot') | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null
      return nodeMap.get('type') as ComponentType | '$slot'
    },

    getNode(nodeId: string): NodeData<ComponentType> | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const type = nodeMap.get('type') as NodeData<ComponentType>['type']
      const propsMap = nodeMap.get('props') as Y.Map<unknown> | undefined

      return {
        type,
        props: propsMap ? createYMapProxy(propsMap, proxyConfig) : null,
        slotName: nodeMap.get('slotName') as string | undefined,
      }
    },

    getAllNodeIds(): IterableIterator<string> {
      return values.keys()
    },

    getChildren(nodeId: string): string[] {
      return tree.getNodeChildrenFromKey(nodeId)
    },

    getNodeProps(nodeId: string): AnyPropsOf<TRegistry> | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const propsMap = nodeMap.get('props') as Y.Map<unknown> | undefined
      if (!propsMap) return null

      return createYMapProxy<AnyPropsOf<TRegistry>>(propsMap, proxyConfig)
    },

    /**
     * Add a new node with strongly-typed props based on component type.
     */
    addNode<TType extends ComponentType>(
      parentId: string,
      type: TType,
      props?: Partial<InputPropsForType<TRegistry, TType>>,
    ) {
      return ydoc.transact(() => {
        return addNodeInternal(parentId, type, props ?? {})
      })
    },

    getRichTextFragment(nodeId: string, fieldPath: string) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const propsMap = nodeMap.get('props') as Y.Map<unknown>
      if (!propsMap) return null

      const parts = fieldPath.split('.')
      let current: unknown = propsMap

      for (const part of parts) {
        if (current instanceof Y.Map) {
          current = current.get(part)
        } else if (current instanceof Y.Array) {
          // Handle array index navigation
          const index = Number.parseInt(part, 10)
          if (Number.isNaN(index)) return null
          current = current.get(index)
        } else {
          return null
        }
      }

      return current instanceof Y.XmlFragment ? current : null
    },

    /**
     * Get the CMS field metadata for a field at the given path.
     */
    getNodeFieldMeta(nodeId: string, fieldPath: string): CMSFieldMeta | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const type = nodeMap.get('type') as string | undefined
      if (!type || !(type in registry)) return null

      const schema = registry[type as ComponentType]
      if (!schema) return null
      return getFieldMetaAtPath(schema.props, fieldPath) ?? null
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

    /**
     * Move a node relative to a target node.
     * - 'inside': Move into target as last child (or into slot if slotName provided)
     * - 'before': Move before target (same parent as target)
     * - 'after': Move after target (same parent as target)
     *
     * @throws Error if slotName is invalid or missing when required
     */
    moveNodeRelativeTo(
      nodeId: string,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      if (position === 'inside') {
        const targetNode = values.get(targetId)
        if (!targetNode) {
          throw new Error(`Target node "${targetId}" not found`)
        }

        const targetType = targetNode.get('type') as string

        // If target is a $slot node, slotName must not be provided
        if (targetType === '$slot') {
          if (slotName) {
            throw new Error(
              `Cannot specify slotName when target is a slot node`,
            )
          }
          const movedNodeType = this.getNodeType(nodeId)
          if (movedNodeType && movedNodeType !== '$slot') {
            validateAllowedType(targetId, movedNodeType)
          }
          moveNode(nodeId, targetId)
          return
        }

        const schema = registry[targetType]
        if (!schema) {
          throw new Error(`Schema not found for type "${targetType}"`)
        }

        const validSlots = schema.slots ? Object.keys(schema.slots) : []

        // Determine the effective slot name
        let effectiveSlotName = slotName

        if (validSlots.length > 0) {
          if (!slotName) {
            // Default to first slot when component has slots but none specified
            effectiveSlotName = validSlots[0]
          } else if (!validSlots.includes(slotName)) {
            throw new Error(
              `Invalid slot "${slotName}" for component "${targetType}". Valid slots: ${validSlots.join(', ')}`,
            )
          }
        } else if (slotName) {
          // Component has no slots but slotName was provided
          throw new Error(
            `Component "${targetType}" has no slots, but slot "${slotName}" was specified`,
          )
        }

        const moveTargetId = effectiveSlotName
          ? `${targetId}:${effectiveSlotName}`
          : targetId
        if (effectiveSlotName) {
          const movedNodeType = this.getNodeType(nodeId)
          if (movedNodeType && movedNodeType !== '$slot') {
            validateAllowedType(moveTargetId, movedNodeType)
          }
        }
        moveNode(nodeId, moveTargetId)
        return
      }

      const targetParent = tree.getNodeParentFromKey(targetId)
      if (!targetParent) return

      const movedNodeType = this.getNodeType(nodeId)
      if (movedNodeType && movedNodeType !== '$slot') {
        validateAllowedType(targetParent, movedNodeType)
      }

      ydoc.transact(() => {
        // First move to parent (removes from current position, places at end)
        moveNode(nodeId, targetParent)

        // Get siblings after the move - nodeId is now at the end
        const siblings = tree.getNodeChildrenFromKey(targetParent)
        const targetIndex = siblings.indexOf(targetId)

        if (targetIndex === -1) return

        // Calculate new index based on position
        const newIndex = position === 'before' ? targetIndex : targetIndex + 1
        moveNode(nodeId, targetParent, newIndex)
      })
    },

    addNodeRelativeTo<TType extends ComponentType>(
      targetId: string,
      position: 'before' | 'after' | 'inside',
      type: TType,
      props?: Partial<InputPropsForType<TRegistry, TType>>,
      slotName?: string,
    ) {
      return ydoc.transact(() => {
        const targetParent = tree.getNodeParentFromKey(targetId)
        if (!targetParent) {
          throw new Error(`Target node "${targetId}" has no parent`)
        }

        const tempParent = position === 'inside' ? targetId : targetParent
        const nodeId = addNodeInternal(tempParent, type, props ?? {})
        this.moveNodeRelativeTo(nodeId, targetId, position, slotName)
        return nodeId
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
