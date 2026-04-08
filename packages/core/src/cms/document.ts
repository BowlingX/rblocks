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

/** Extract slot names for a component type from the registry */
export type SlotNamesOf<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = TRegistry[TType] extends { slots?: infer S }
  ? S extends Record<string, unknown>
    ? keyof S & string
    : never
  : never

export interface ComponentNodeData<TType extends string = string> {
  type: TType
  props: YMapProxy<Record<string, unknown>> | null
  slotName?: undefined
  symbolId?: undefined
}

export interface SlotNodeData {
  type: typeof NODE_TYPE_SLOT
  props: YMapProxy<Record<string, unknown>> | null
  slotName: string
  symbolId?: undefined
}

export interface SymbolRefNodeData {
  type: typeof NODE_TYPE_SYMBOL_REF
  props: YMapProxy<Record<string, unknown>> | null
  slotName?: undefined
  symbolId: string
}

export type NodeData<TType extends string = string> =
  | ComponentNodeData<TType>
  | SlotNodeData
  | SymbolRefNodeData

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc
  registry: TRegistry
}

export const NODE_TYPE_SLOT = '$slot' as const
export const NODE_TYPE_SYMBOL_REF = '$symbol-ref' as const

export type InternalNodeType =
  | typeof NODE_TYPE_SLOT
  | typeof NODE_TYPE_SYMBOL_REF
type NodeType = InternalNodeType | (string & {})

type NodeMapValue = string | PropsMap | MetaMap
type NodeMap = Y.Map<NodeMapValue>
type PropsMap = Y.Map<unknown>
type MetaMap = Y.Map<string>

function nodeMapType(nodeMap: NodeMap): NodeType {
  return nodeMap.get('type') as NodeType
}

function nodeMapProps(nodeMap: NodeMap): PropsMap | undefined {
  return nodeMap.get('props') as PropsMap | undefined
}

function nodeMapSlotName(nodeMap: NodeMap): string | undefined {
  return nodeMap.get('slotName') as string | undefined
}

function nodeMapMeta(nodeMap: NodeMap): MetaMap {
  return nodeMap.get('meta') as MetaMap
}

function createComponentNodeMap(type: string, propsMap: PropsMap): NodeMap {
  return new Y.Map<NodeMapValue>([
    ['type', type],
    ['props', propsMap],
    ['meta', new Y.Map<string>()],
  ])
}

function createSlotNodeMap(slotName: string): NodeMap {
  return new Y.Map<NodeMapValue>([
    ['type', NODE_TYPE_SLOT],
    ['slotName', slotName],
    ['props', new Y.Map()],
    ['meta', new Y.Map<string>()],
  ])
}

function createSymbolRefNodeMap(symbolId: string): NodeMap {
  return new Y.Map<NodeMapValue>([
    ['type', NODE_TYPE_SYMBOL_REF],
    ['symbolId', symbolId],
    ['props', new Y.Map()],
    ['meta', new Y.Map<string>()],
  ])
}

function symbolRefId(nodeMap: NodeMap): string | null {
  return (nodeMap.get('symbolId') as string) ?? null
}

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

type NodeValues = Y.Map<NodeMap | null>

type NodeTree = Ytree<NodeMap>

function remapSubtreeIds(
  sourceTree: NodeTree,
  sourceValues: NodeValues,
  nodeId: string,
  targetTree: NodeTree,
  targetValues: NodeValues,
  rootMapping: string,
) {
  const idMapping = new Map<string, string>()
  idMapping.set(nodeId, rootMapping)

  const rootValue = sourceValues.get(nodeId)
  if (rootValue) {
    targetValues.set(rootMapping, rootValue.clone())
  }

  for (const descId of sourceTree.getAllDescendants(nodeId)) {
    const descValue = sourceValues.get(descId)
    if (!descValue) continue

    const descType = nodeMapType(descValue)

    let newId: string
    if (descType === NODE_TYPE_SLOT) {
      const slotName = nodeMapSlotName(descValue)!
      const ownerOldId = descId.slice(0, descId.lastIndexOf(':'))
      const ownerNewId = idMapping.get(ownerOldId)
      if (!ownerNewId) continue
      newId = `${ownerNewId}:${slotName}`
    } else {
      newId = targetTree.generateNodeKey()
    }
    idMapping.set(descId, newId)

    const oldParentId = sourceTree.getNodeParentFromKey(descId)
    if (!oldParentId) continue
    const newParentId = idMapping.get(oldParentId)
    if (!newParentId) continue

    targetTree.createNode(newParentId, newId, null)
    targetValues.set(newId, descValue.clone())
  }

  return idMapping
}

function findSymbolPageDocDeep<T>(
  symbolId: string,
  symbolPageDocs: Map<string, T>,
): T | null {
  const direct = symbolPageDocs.get(symbolId)
  if (direct) return direct
  for (const child of symbolPageDocs.values()) {
    if (child && typeof child === 'object' && 'getAllSymbolPageDocs' in child) {
      const found = findSymbolPageDocDeep(
        symbolId,
        (
          child as { getAllSymbolPageDocs: () => Map<string, T> }
        ).getAllSymbolPageDocs(),
      )
      if (found) return found
    }
  }
  return null
}

export function createPageDocument<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const { ydoc, registry } = config

  type ComponentType = keyof TRegistry & string

  const structure = ydoc.getMap<Y.Map<string>>('structure')
  const values: NodeValues = ydoc.getMap('values')
  const symbols = ydoc.getMap<Y.Doc>('symbols')
  const meta = ydoc.getMap<string>('meta')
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
    const parentType = nodeMapType(parentNode)
    if (parentType !== NODE_TYPE_SLOT) return

    const parentSlotName = nodeMapSlotName(parentNode)
    if (!parentSlotName) return

    const ownerNodeId = parentId.slice(0, parentId.lastIndexOf(':'))
    const ownerNode = values.get(ownerNodeId)
    if (!ownerNode) return

    const ownerType = nodeMapType(ownerNode)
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

  function captureNodePosition(nodeId: string) {
    const parentId = tree.getNodeParentFromKey(nodeId)
    if (!parentId) return null
    const siblings = tree.getNodeChildrenFromKey(parentId)
    const index = siblings.indexOf(nodeId)
    const prevSibling = index > 0 ? siblings[index - 1] : null
    return { parentId, index, prevSibling }
  }

  function restoreNodePosition(
    nodeId: string,
    position: NonNullable<ReturnType<typeof captureNodePosition>>,
  ) {
    if (position.index === 0) {
      tree.setNodeOrderToStart(nodeId)
    } else if (position.prevSibling) {
      tree.setNodeAfter(nodeId, position.prevSibling)
    }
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

  const symbolPageDocs = new Map<
    string,
    ReturnType<typeof createPageDocument<TRegistry>>
  >()
  const symbolDocReadyListeners = new Set<(symbolId: string) => void>()

  function notifySymbolDocReady(symbolId: string) {
    for (const listener of symbolDocReadyListeners) {
      listener(symbolId)
    }
  }

  function tryCreateSymbolPageDoc(symbolId: string) {
    if (symbolPageDocs.has(symbolId)) return
    const symbolYdoc = symbols.get(symbolId)
    if (!symbolYdoc) return
    if (symbolYdoc.getMap('structure').size === 0) {
      symbolYdoc.on('update', function onUpdate() {
        if (symbolYdoc.getMap('structure').size > 0) {
          symbolYdoc.off('update', onUpdate)
          if (!symbolPageDocs.has(symbolId)) {
            symbolPageDocs.set(
              symbolId,
              createPageDocument({ ydoc: symbolYdoc, registry }),
            )
            notifySymbolDocReady(symbolId)
          }
        }
      })
      return
    }
    symbolPageDocs.set(
      symbolId,
      createPageDocument({ ydoc: symbolYdoc, registry }),
    )
    notifySymbolDocReady(symbolId)
  }

  for (const symbolId of symbols.keys()) {
    tryCreateSymbolPageDoc(symbolId)
  }

  symbols.observe((event) => {
    for (const [key, change] of event.changes.keys) {
      if (change.action === 'add') {
        tryCreateSymbolPageDoc(key)
      } else if (change.action === 'delete') {
        symbolPageDocs.delete(key)
      }
    }
  })

  const doc = {
    tree,
    ydoc,
    registry,
    undoManager,

    getName() {
      return meta.get('name') ?? null
    },

    setName(name: string) {
      meta.set('name', name)
    },

    getNodeName(nodeId: string) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null
      return nodeMapMeta(nodeMap).get('name') ?? null
    },

    setNodeName(nodeId: string, name: string) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return
      ydoc.transact(() => {
        nodeMapMeta(nodeMap).set('name', name)
      })
    },

    getNodeType(nodeId: string): (ComponentType | InternalNodeType) | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null
      return nodeMapType(nodeMap) as ComponentType | InternalNodeType
    },

    getNode(nodeId: string): NodeData<ComponentType> | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const type = nodeMapType(nodeMap)
      const propsMap = nodeMapProps(nodeMap)
      const props = propsMap ? createYMapProxy(propsMap, proxyConfig) : null

      if (type === NODE_TYPE_SLOT) {
        return {
          type: NODE_TYPE_SLOT,
          props,
          slotName: nodeMapSlotName(nodeMap)!,
        }
      }
      if (type === NODE_TYPE_SYMBOL_REF) {
        return {
          type: NODE_TYPE_SYMBOL_REF,
          props,
          symbolId: symbolRefId(nodeMap)!,
        }
      }
      return { type: type as ComponentType, props }
    },

    getAllNodeIds(): IterableIterator<string> {
      return values.keys()
    },

    /** @param nodeId - A node ID or slot ID (`${nodeId}:${slotName}`) to get children of */
    getChildren(nodeId: string): string[] {
      return tree.getNodeChildrenFromKey(nodeId)
    },

    getNodeProps(nodeId: string): AnyPropsOf<TRegistry> | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const propsMap = nodeMapProps(nodeMap)
      if (!propsMap) return null

      return createYMapProxy<AnyPropsOf<TRegistry>>(propsMap, proxyConfig)
    },

    /**
     * Add a new node. The `parentId` can be `'root'`, a node ID, or a
     * slot ID using the `${nodeId}:${slotName}` convention.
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

      const propsMap = nodeMapProps(nodeMap)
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

      const type = nodeMapType(nodeMap)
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

      const propsMap = nodeMapProps(nodeMap)
      if (!propsMap) return

      ydoc.transact(() => {
        for (const [key, value] of Object.entries(props)) {
          propsMap.set(key, value)
        }
      })
    },

    /**
     * Move a node relative to a target node. The `targetId` can be a node ID
     * or a slot ID (`${nodeId}:${slotName}`).
     *
     * - 'inside': Move into target as last child (or into slot if slotName provided)
     * - 'before': Move before target (same parent as target)
     * - 'after': Move after target (same parent as target)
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

        const targetType = nodeMapType(targetNode)

        // If target is a $slot node, slotName must not be provided
        if (targetType === NODE_TYPE_SLOT) {
          if (slotName) {
            throw new Error(
              `Cannot specify slotName when target is a slot node`,
            )
          }
          const movedNodeType = this.getNodeType(nodeId)
          if (movedNodeType && movedNodeType !== NODE_TYPE_SLOT) {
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
          if (movedNodeType && movedNodeType !== NODE_TYPE_SLOT) {
            validateAllowedType(moveTargetId, movedNodeType)
          }
        }
        moveNode(nodeId, moveTargetId)
        return
      }

      const targetParent = tree.getNodeParentFromKey(targetId)
      if (!targetParent) return

      const movedNodeType = this.getNodeType(nodeId)
      if (movedNodeType && movedNodeType !== NODE_TYPE_SLOT) {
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

    /**
     * Add a node relative to `targetId` (node ID or `${nodeId}:${slotName}`).
     * The `slotName` is only used when position is `'inside'`.
     */
    addNodeRelativeTo<TType extends ComponentType>(
      targetId: string,
      position: 'before' | 'after' | 'inside',
      type: TType,
      props?: Partial<InputPropsForType<TRegistry, TType>>,
      slotName?: SlotNamesOf<TRegistry, ComponentType> | (string & {}),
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

    duplicateNode(nodeId: string) {
      return ydoc.transact(() => {
        const nodeMap = values.get(nodeId)
        if (!nodeMap) throw new Error(`Node "${nodeId}" not found`)

        const type = nodeMapType(nodeMap)
        if (type === NODE_TYPE_SLOT) {
          throw new Error('Cannot duplicate a slot node')
        }

        const parentId = tree.getNodeParentFromKey(nodeId)
        if (!parentId) throw new Error(`Node "${nodeId}" has no parent`)

        const newNodeId = tree.generateNodeKey()
        tree.createNode(parentId, newNodeId, null)

        remapSubtreeIds(tree, values, nodeId, tree, values, newNodeId)

        tree.setNodeAfter(newNodeId, nodeId)

        return newNodeId
      })
    },

    addSymbolRef(parentId: string, symbolId: string) {
      return ydoc.transact(() => {
        const symbolDoc = symbols.get(symbolId)
        if (!symbolDoc) {
          throw new Error(`Symbol "${symbolId}" not found`)
        }

        const nodeId = tree.generateNodeKey()
        tree.createNode(parentId, nodeId, null)
        values.set(nodeId, createSymbolRefNodeMap(symbolId))
        return nodeId
      })
    },

    createSymbolFromNode(nodeId: string) {
      return ydoc.transact(() => {
        const nodeMap = values.get(nodeId)
        if (!nodeMap) throw new Error(`Node "${nodeId}" not found`)

        const type = nodeMapType(nodeMap)
        if (type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) {
          throw new Error(`Cannot create symbol from "${type}" node`)
        }

        const symbolDoc = new Y.Doc()
        const symbolStructure = symbolDoc.getMap<Y.Map<string>>('structure')
        const symbolValues = symbolDoc.getMap<NodeMap | null>('values')
        const symbolTree = new Ytree(symbolStructure, symbolValues)

        symbolDoc.transact(() => {
          const symbolNodeId = symbolTree.generateNodeKey()
          symbolTree.createNode('root', symbolNodeId, null)
          remapSubtreeIds(
            tree,
            values,
            nodeId,
            symbolTree,
            symbolValues,
            symbolNodeId,
          )
        })

        const symbolId = symbolDoc.guid
        symbols.set(symbolId, symbolDoc)

        const position = captureNodePosition(nodeId)
        if (!position) throw new Error(`Node "${nodeId}" has no parent`)

        this.deleteNode(nodeId)

        const refNodeId = tree.generateNodeKey()
        tree.createNode(position.parentId, refNodeId, null)
        values.set(refNodeId, createSymbolRefNodeMap(symbolId))

        restoreNodePosition(refNodeId, position)

        return { symbolId, refNodeId, symbolDoc }
      })
    },

    unlinkSymbol(refNodeId: string) {
      return ydoc.transact(() => {
        const refNodeMap = values.get(refNodeId)
        if (!refNodeMap) throw new Error(`Node "${refNodeId}" not found`)

        if (nodeMapType(refNodeMap) !== NODE_TYPE_SYMBOL_REF) {
          throw new Error(`Node "${refNodeId}" is not a symbol reference`)
        }

        const symId = symbolRefId(refNodeMap)
        if (!symId) throw new Error(`Node "${refNodeId}" has no symbolId`)
        const symbolYdoc = symbols.get(symId)
        if (!symbolYdoc) throw new Error(`Symbol "${symId}" not found`)

        const symbolStructure = symbolYdoc.getMap<Y.Map<string>>('structure')
        const symbolValues = symbolYdoc.getMap<NodeMap | null>('values')
        const symbolTree = new Ytree(symbolStructure, symbolValues)
        const symbolSymbols = symbolYdoc.getMap<Y.Doc>('symbols')

        const position = captureNodePosition(refNodeId)
        if (!position) throw new Error(`Node "${refNodeId}" has no parent`)

        const symbolRootChildren = symbolTree.getNodeChildrenFromKey('root')
        if (symbolRootChildren.length === 0)
          throw new Error(`Symbol "${symId}" has no content`)

        this.deleteNode(refNodeId)

        const newNodeIds: string[] = []

        for (const childId of symbolRootChildren) {
          const newId = tree.generateNodeKey()
          tree.createNode(position.parentId, newId, null)

          remapSubtreeIds(
            symbolTree,
            symbolValues,
            childId,
            tree,
            values,
            newId,
          )

          if (newNodeIds.length === 0) {
            restoreNodePosition(newId, position)
          } else {
            tree.setNodeAfter(newId, newNodeIds[newNodeIds.length - 1]!)
          }

          newNodeIds.push(newId)
        }

        for (const [
          nestedSymbolId,
          nestedSymbolYdoc,
        ] of symbolSymbols.entries()) {
          if (!symbols.has(nestedSymbolId)) {
            const clonedDoc = new Y.Doc({ guid: nestedSymbolId })
            Y.applyUpdate(clonedDoc, Y.encodeStateAsUpdate(nestedSymbolYdoc))
            symbols.set(nestedSymbolId, clonedDoc)
          }
        }

        return newNodeIds
      })
    },

    getSymbolDoc(symbolId: string) {
      return symbols.get(symbolId) ?? null
    },

    getSymbolName(symbolId: string) {
      const symbolDoc = symbols.get(symbolId)
      if (!symbolDoc) return null
      return symbolDoc.getMap<string>('meta').get('name') ?? null
    },

    getSymbolIds() {
      return Array.from(symbols.keys())
    },

    getSymbolPageDoc(symbolId: string) {
      return symbolPageDocs.get(symbolId) ?? null
    },

    getAllSymbolPageDocs() {
      return symbolPageDocs
    },

    allDocs() {
      const result = [doc]
      for (const child of symbolPageDocs.values()) {
        result.push(...(child.allDocs() as typeof result))
      }
      return result
    },

    findSymbolPageDoc(symbolId: string) {
      return findSymbolPageDocDeep(symbolId, symbolPageDocs)
    },

    onSymbolDocReady(callback: (symbolId: string) => void) {
      symbolDocReadyListeners.add(callback)
    },

    offSymbolDocReady(callback: (symbolId: string) => void) {
      symbolDocReadyListeners.delete(callback)
    },

    isSymbolRef(nodeId: string) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return false
      return nodeMapType(nodeMap) === NODE_TYPE_SYMBOL_REF
    },

    getSymbolRefId(nodeId: string) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null
      if (nodeMapType(nodeMap) !== NODE_TYPE_SYMBOL_REF) return null
      return symbolRefId(nodeMap)
    },
  }

  return doc
}

export type PageDocument<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocument<TRegistry>
>
