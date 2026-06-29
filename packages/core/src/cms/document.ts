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
  type ProxyConfig,
  type YMapProxy,
  Ytree,
  cloneYValue,
  createYMapProxy,
  isListContainer,
  processPendingFragments,
  resolveListSegment,
  toYjs,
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

export interface SymbolStore<TRegistry extends SchemaRegistry> {
  symbols: Y.Map<Y.Doc>
  pageDocs: Map<string, ReturnType<typeof createPageDocument<TRegistry>>>
  readyListeners: Set<(symbolId: string) => void>
  removedListeners: Set<(symbolId: string) => void>
  rootDoc?: ReturnType<typeof createPageDocument<TRegistry>>
}

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc
  registry: TRegistry
  /** Document type identifier, written to `meta.type` on first init when not already set. Top-level docs only. */
  type?: string
  /** This document's own id. The room Y.Doc has a random guid, so self-reference checks need the real id. */
  documentId?: string
  symbolStore?: SymbolStore<TRegistry>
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
  const idMapping = new Map<string, string>([[nodeId, rootMapping]])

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

const PAGE_CONTENT_KEYS = ['structure', 'values', 'meta'] as const

export function replacePageDocContent(target: Y.Doc, source: Y.Doc) {
  for (const key of PAGE_CONTENT_KEYS) {
    const targetMap = target.getMap<unknown>(key)
    const sourceMap = source.getMap<unknown>(key)
    targetMap.clear()
    for (const [nodeKey, value] of sourceMap.entries()) {
      targetMap.set(nodeKey, cloneYValue(value))
    }
  }
}

export function restorePageContent(
  target: Y.Doc,
  source: Y.Doc,
  deletedSymbolIds: Iterable<string>,
) {
  replacePageDocContent(target, source)
  const page = createPageDocument({ ydoc: target, registry: {} })
  let stripped = false
  for (const symbolId of deletedSymbolIds) {
    page.removeSymbolRefs(symbolId)
    stripped = true
  }
  if (!stripped) page.reconcileSymbolsMap()
}

export function createPageDocument<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const { ydoc, registry, type: initialType } = config

  type ComponentType = keyof TRegistry & string

  const structure = ydoc.getMap<Y.Map<string>>('structure')
  const values: NodeValues = ydoc.getMap('values')
  const symbols = config.symbolStore?.symbols ?? ydoc.getMap<Y.Doc>('symbols')
  const meta = ydoc.getMap<unknown>('meta')
  if (initialType && !meta.get('type')) {
    meta.set('type', initialType)
  }
  const tree = new Ytree(structure, values)

  const selfDocumentId = config.documentId ?? ydoc.guid

  const proxyConfig: ProxyConfig = { doc: ydoc }

  function getOrCreateMetaFields(): Y.Map<unknown> {
    const existing = meta.get('fields')
    if (existing instanceof Y.Map) return existing as Y.Map<unknown>
    const created = new Y.Map<unknown>()
    meta.set('fields', created)
    return created
  }

  function getMetaFieldsOrNull(): Y.Map<unknown> | null {
    const existing = meta.get('fields')
    return existing instanceof Y.Map ? (existing as Y.Map<unknown>) : null
  }

  function getSchema(type: ComponentType): ComponentSchemaInput {
    const schema = registry[type]
    if (!schema) throw new Error(`Unknown component type: ${type}`)
    return schema
  }

  function requireNodeType(nodeId: string): NodeType {
    const nodeMap = values.get(nodeId)
    if (!nodeMap) throw new Error(`Node "${nodeId}" not found`)
    return nodeMapType(nodeMap)
  }

  function resolveSlotConstraint(parentId: string) {
    const parentNode = values.get(parentId)
    if (!parentNode) return null
    if (nodeMapType(parentNode) !== NODE_TYPE_SLOT) return null

    const parentSlotName = nodeMapSlotName(parentNode)
    if (!parentSlotName) return null

    const ownerNodeId = parentId.slice(0, parentId.lastIndexOf(':'))
    const ownerNode = values.get(ownerNodeId)
    if (!ownerNode) return null

    const ownerType = nodeMapType(ownerNode)
    const slotDef = registry[ownerType]?.slots?.[parentSlotName]
    if (!slotDef?.allowedTypes || slotDef.allowedTypes.length === 0) return null

    return {
      ownerType,
      slotName: parentSlotName,
      allowed: slotDef.allowedTypes.map((s) => s.type),
    }
  }

  function isChildTypeAllowed(parentId: string, childType: string) {
    const constraint = resolveSlotConstraint(parentId)
    return !constraint || constraint.allowed.includes(childType)
  }

  function validateAllowedType(parentId: string, childType: string) {
    const constraint = resolveSlotConstraint(parentId)
    if (constraint && !constraint.allowed.includes(childType)) {
      throw new Error(
        `Type "${childType}" is not allowed in slot "${constraint.slotName}" of "${constraint.ownerType}". Allowed types: ${constraint.allowed.join(', ')}`,
      )
    }
  }

  function resolveInsideMoveTarget(targetId: string, slotName?: string) {
    const targetNode = values.get(targetId)
    if (!targetNode) throw new Error(`Target node "${targetId}" not found`)

    const targetType = nodeMapType(targetNode)
    if (targetType === NODE_TYPE_SLOT) {
      if (slotName)
        throw new Error(`Cannot specify slotName when target is a slot node`)
      return targetId
    }

    const schema = registry[targetType]
    if (!schema) throw new Error(`Schema not found for type "${targetType}"`)

    const validSlots = schema.slots ? Object.keys(schema.slots) : []
    let effectiveSlotName = slotName
    if (validSlots.length > 0) {
      if (!slotName) effectiveSlotName = validSlots[0]
      else if (!validSlots.includes(slotName))
        throw new Error(
          `Invalid slot "${slotName}" for component "${targetType}". Valid slots: ${validSlots.join(', ')}`,
        )
    } else if (slotName) {
      throw new Error(
        `Component "${targetType}" has no slots, but slot "${slotName}" was specified`,
      )
    }

    return effectiveSlotName ? `${targetId}:${effectiveSlotName}` : targetId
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
      tree.setNodeOrderToEnd(nodeId)
    })
  }

  const undoManager = new Y.UndoManager([structure, values, meta], {
    captureTimeout: 500,
    trackedOrigins: new Set([null, ySyncPluginKey]),
  })

  const symbolPageDocs =
    config.symbolStore?.pageDocs ??
    new Map<string, ReturnType<typeof createPageDocument<TRegistry>>>()
  const symbolDocReadyListeners =
    config.symbolStore?.readyListeners ?? new Set<(symbolId: string) => void>()
  const symbolRemovedListeners =
    config.symbolStore?.removedListeners ??
    new Set<(symbolId: string) => void>()

  const symbolStore: SymbolStore<TRegistry> = config.symbolStore ?? {
    symbols,
    pageDocs: symbolPageDocs,
    readyListeners: symbolDocReadyListeners,
    removedListeners: symbolRemovedListeners,
  }
  const ownsSymbolStore = !config.symbolStore

  function notifySymbolDocReady(symbolId: string) {
    for (const listener of symbolDocReadyListeners) {
      listener(symbolId)
    }
  }

  function notifySymbolRemoved(symbolId: string) {
    for (const listener of symbolRemovedListeners) {
      listener(symbolId)
    }
  }

  function registerReferencedSymbols(
    page: ReturnType<typeof createPageDocument<TRegistry>>,
  ) {
    const owner = symbols.doc ?? ydoc
    owner.transact(() => {
      for (const sid of page.getReferencedSymbolIds()) {
        if (sid === selfDocumentId) continue
        if (!symbols.has(sid)) symbols.set(sid, new Y.Doc({ guid: sid }))
      }
    })
  }

  function symbolReferencedInRoom(symbolId: string) {
    const docs = [symbolStore.rootDoc, ...symbolPageDocs.values()]
    for (const candidate of docs) {
      if (candidate?.getReferencedSymbolIds().includes(symbolId)) return true
    }
    return false
  }

  function tryCreateSymbolPageDoc(symbolId: string) {
    if (symbolPageDocs.has(symbolId)) return
    const symbolYdoc = symbols.get(symbolId)
    if (!symbolYdoc) return
    const create = () => {
      if (symbolPageDocs.has(symbolId)) return
      const page = createPageDocument({
        ydoc: symbolYdoc,
        registry,
        symbolStore,
      })
      symbolPageDocs.set(symbolId, page)
      registerReferencedSymbols(page)
      symbolYdoc.getMap('values').observe(() => registerReferencedSymbols(page))
      notifySymbolDocReady(symbolId)
    }
    if (symbolYdoc.getMap('structure').size === 0) {
      symbolYdoc.on('update', function onUpdate() {
        if (symbolYdoc.getMap('structure').size > 0) {
          symbolYdoc.off('update', onUpdate)
          create()
        }
      })
      return
    }
    create()
  }

  function placeRelativeTo(
    targetId: string,
    position: 'before' | 'after' | 'inside',
    slotName: string | undefined,
    createNode: (parentId: string) => string,
  ) {
    return ydoc.transact(() => {
      const targetParent = tree.getNodeParentFromKey(targetId)
      if (!targetParent) {
        throw new Error(`Target node "${targetId}" has no parent`)
      }
      const tempParent =
        position === 'inside'
          ? resolveInsideMoveTarget(targetId, slotName)
          : targetParent
      const nodeId = createNode(tempParent)
      doc.moveNodeRelativeTo(nodeId, targetId, position, slotName)
      return nodeId
    })
  }

  const doc = {
    tree,
    ydoc,
    registry,
    undoManager,
    documentId: selfDocumentId,

    getName() {
      const value = meta.get('name')
      return typeof value === 'string' ? value : null
    },

    setName(name: string) {
      meta.set('name', name)
    },

    getDocType() {
      const value = meta.get('type')
      return typeof value === 'string' ? value : null
    },

    getMeta() {
      return meta
    },

    getMetaFields() {
      return getMetaFieldsOrNull()
    },

    getMetaFieldsProxy() {
      return createYMapProxy<Record<string, unknown>>(
        getOrCreateMetaFields(),
        proxyConfig,
      )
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

    /**
     * Non-throwing predicate mirroring the slot `allowedTypes` validation in
     * {@link moveNodeRelativeTo} / {@link addNodeRelativeTo}. Returns `false`
     * when placing `childType` relative to `targetId` would be rejected, so a
     * `true` result guarantees the corresponding move/add will not throw on
     * type validation. `targetId` may be a node id or a slot id
     * (`${nodeId}:${slotName}`).
     */
    canDropType(
      childType: string,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      try {
        const parentId =
          position === 'inside'
            ? resolveInsideMoveTarget(targetId, slotName)
            : tree.getNodeParentFromKey(targetId)
        return parentId ? isChildTypeAllowed(parentId, childType) : false
      } catch {
        return false
      }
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
        if (isListContainer(current)) {
          current = resolveListSegment(current, part)
          if (current === undefined) return null
        } else if (current instanceof Y.Map) {
          current = current.get(part)
        } else if (current instanceof Y.Array) {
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
        const moveTargetId = resolveInsideMoveTarget(targetId, slotName)
        const movedNodeType = this.getNodeType(nodeId)
        if (movedNodeType && movedNodeType !== NODE_TYPE_SLOT) {
          validateAllowedType(moveTargetId, movedNodeType)
        }
        moveNode(nodeId, moveTargetId)
        return
      }

      if (nodeId === targetId) return

      const targetParent = tree.getNodeParentFromKey(targetId)
      if (!targetParent) return

      const movedNodeType = this.getNodeType(nodeId)
      if (movedNodeType && movedNodeType !== NODE_TYPE_SLOT) {
        validateAllowedType(targetParent, movedNodeType)
      }

      ydoc.transact(() => {
        moveNode(nodeId, targetParent)

        const siblings = tree.getNodeChildrenFromKey(targetParent)
        const targetIndex = siblings.indexOf(targetId)

        if (targetIndex === -1) return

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
      return placeRelativeTo(targetId, position, slotName, (parentId) =>
        addNodeInternal(parentId, type, props ?? {}),
      )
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
        const type = requireNodeType(nodeId)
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

    addSymbolRef(parentId: string, symbolId: string, name?: string) {
      return ydoc.transact(() => {
        if (symbolId === selfDocumentId) {
          throw new Error('Cannot reference a symbol within itself')
        }

        validateAllowedType(parentId, NODE_TYPE_SYMBOL_REF)

        if (!symbols.has(symbolId)) {
          symbols.set(symbolId, new Y.Doc({ guid: symbolId }))
        }

        const nodeId = tree.generateNodeKey()
        tree.createNode(parentId, nodeId, null)
        const nodeMap = createSymbolRefNodeMap(symbolId)
        values.set(nodeId, nodeMap)
        if (name) nodeMapMeta(nodeMap).set('name', name)
        return nodeId
      })
    },

    addSymbolRefRelativeTo(
      targetId: string,
      position: 'before' | 'after' | 'inside',
      symbolId: string,
      name?: string,
      slotName?: string,
    ) {
      return placeRelativeTo(targetId, position, slotName, (parentId) =>
        this.addSymbolRef(parentId, symbolId, name),
      )
    },

    createSymbolFromNode(nodeId: string) {
      return ydoc.transact(() => {
        const type = requireNodeType(nodeId)
        if (type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) {
          throw new Error(`Cannot create symbol from "${type}" node`)
        }

        const symbolDoc = new Y.Doc({ guid: crypto.randomUUID() })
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
            tree.setNodeAfter(newId, newNodeIds.at(-1)!)
          }

          newNodeIds.push(newId)
        }

        registerReferencedSymbols(this)

        return newNodeIds
      })
    },

    getReferencedSymbolIds() {
      const ids = new Set<string>()
      for (const nodeId of this.getAllNodeIds()) {
        if (this.isSymbolRef(nodeId)) {
          const sid = this.getSymbolRefId(nodeId)
          if (sid) ids.add(sid)
        }
      }
      return [...ids]
    },

    reconcileSymbolsMap() {
      registerReferencedSymbols(this)
    },

    removeSymbolRefs(symbolId: string) {
      return ydoc.transact(() => {
        const targets: string[] = []
        for (const nodeId of this.getAllNodeIds()) {
          if (
            this.isSymbolRef(nodeId) &&
            this.getSymbolRefId(nodeId) === symbolId
          ) {
            targets.push(nodeId)
          }
        }
        for (const nodeId of targets) this.deleteNode(nodeId)
        if (symbols.has(symbolId) && !symbolReferencedInRoom(symbolId)) {
          symbols.delete(symbolId)
        }
        return targets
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
      const root = symbolStore.rootDoc
      if (root && symbolId === root.documentId) return root
      return symbolPageDocs.get(symbolId) ?? null
    },

    getAllSymbolPageDocs() {
      return symbolPageDocs
    },

    allDocs() {
      return [doc, ...symbolPageDocs.values()]
    },

    findSymbolPageDoc(symbolId: string) {
      const root = symbolStore.rootDoc
      if (root && symbolId === root.documentId) return root
      return symbolPageDocs.get(symbolId) ?? null
    },

    onSymbolDocReady(callback: (symbolId: string) => void) {
      symbolDocReadyListeners.add(callback)
    },

    offSymbolDocReady(callback: (symbolId: string) => void) {
      symbolDocReadyListeners.delete(callback)
    },

    onSymbolRemoved(callback: (symbolId: string) => void) {
      symbolRemovedListeners.add(callback)
    },

    offSymbolRemoved(callback: (symbolId: string) => void) {
      symbolRemovedListeners.delete(callback)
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

  if (ownsSymbolStore) {
    symbolStore.rootDoc = doc
    registerReferencedSymbols(doc)
    for (const symbolId of symbols.keys()) {
      tryCreateSymbolPageDoc(symbolId)
    }
    symbols.observe((event) => {
      for (const [key, change] of event.changes.keys) {
        if (change.action === 'add') {
          tryCreateSymbolPageDoc(key)
        } else if (change.action === 'delete') {
          symbolPageDocs.delete(key)
          notifySymbolRemoved(key)
        }
      }
    })
    values.observe(() => registerReferencedSymbols(doc))
  }

  return doc
}

export type PageDocument<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocument<TRegistry>
>
