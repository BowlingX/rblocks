import { ySyncPluginKey } from '@tiptap/y-tiptap'
import { get, set } from 'es-toolkit/compat'
import * as Y from 'yjs'

import type { DefaultSlotChild, DocumentTypeRegistry } from '#schema'

import { referenceKey } from '#cms/static/serialize.js'
import { type CMSFieldMeta, getFieldMetaAtPath } from '#schema/meta'
import { parseIndexSegment } from '#utils/index-segment.js'
import {
  type ProxyConfig,
  Ytree,
  createYMapProxy,
  isListContainer,
  resolveListSegment,
} from '#yjs'

import { createNodeFactory } from './node-factory.js'
import {
  type NodeValues,
  type PropsMap,
  createSymbolRefNodeMap,
  nodeMapMeta,
  nodeMapProps,
  nodeMapSlotName,
  nodeMapType,
  symbolRefId,
} from './node-map.js'
import { createNodePlacement } from './node-placement.js'
import {
  type NodeSnapshot,
  encodeNodeSnapshot,
  isSnapshotCompatible,
} from './node-snapshot.js'
import { resolveRootAllowedTypes } from './reachable-types.js'
import { createReferenceIndex } from './reference-index.js'
import { cloneSubtree, openNodeTree } from './remap-subtree.js'
import { type TypeConstraint, createSlotRules } from './slot-rules.js'
import {
  type PreparedSymbol,
  createSymbolFromNodeOps,
} from './symbol-from-node.js'
import { type SymbolStore, createSymbolRuntime } from './symbol-runtime.js'
import {
  type AnyPropsOf,
  type InputPropsForType,
  type InternalNodeType,
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PropsForType,
  type SchemaRegistry,
  type SlotNamesOf,
} from './types.js'

export interface PageDocumentConfig<TRegistry extends SchemaRegistry> {
  ydoc: Y.Doc
  registry: TRegistry
  /** Document type identifier, written to `meta.type` on first init when not already set. Top-level docs only. */
  type?: string
  /** This document's own id. The room Y.Doc has a random guid, so self-reference checks need the real id. */
  documentId?: string
  /** Enables root `allowedTypes` enforcement for the document's type. Resolved lazily per check, as `meta.type` syncs in asynchronously. */
  documentTypeRegistry?: DocumentTypeRegistry
  symbolStore?: SymbolStore
}

function resolveYjsFieldPath(root: PropsMap, fieldPath: string): unknown {
  const parts = fieldPath.split('.')
  let current: unknown = root

  for (const part of parts) {
    if (isListContainer(current)) {
      current = resolveListSegment(current, part)
      if (current === undefined) return null
    } else if (current instanceof Y.Map) {
      current = current.get(part)
    } else if (current instanceof Y.Array) {
      const index = parseIndexSegment(part)
      if (index === undefined) return null
      current = current.get(index)
    } else {
      return null
    }
  }

  return current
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
  const nodes = { tree, values }

  const selfDocumentId = config.documentId ?? ydoc.guid

  const proxyConfig: ProxyConfig = { doc: ydoc }

  function currentDocType() {
    const value = meta.get('type')
    return typeof value === 'string' ? value : null
  }

  let rootConstraintDocType: string | null = null
  let rootConstraint: TypeConstraint | null = null
  function resolveRootConstraint() {
    const docType = currentDocType()
    if (docType !== rootConstraintDocType) {
      rootConstraintDocType = docType
      const allowed = resolveRootAllowedTypes(
        config.documentTypeRegistry,
        docType,
      )
      rootConstraint = allowed
        ? { allowed, where: `at the root of a "${docType}" document` }
        : null
    }
    return rootConstraint
  }

  const slotRules = createSlotRules(values, registry, {
    rootId: tree.getRootId(),
    resolveRootConstraint,
  })
  const placement = createNodePlacement(ydoc, tree)
  const { addNodeInternal } = createNodeFactory({
    tree,
    values,
    registry,
    slotRules,
  })

  const symbolStore: SymbolStore = config.symbolStore ?? {
    symbols,
    pageDocs: new Map<string, PageDocument<SchemaRegistry>>(),
    readyListeners: new Set<(symbolId: string) => void>(),
    removedListeners: new Set<(symbolId: string) => void>(),
  }
  const {
    pageDocs: symbolPageDocs,
    readyListeners,
    removedListeners,
  } = symbolStore

  const symbolRuntime = createSymbolRuntime({
    ydoc,
    selfDocumentId,
    store: symbolStore,
    ownsStore: !config.symbolStore,
    createPage: (symbolYdoc): PageDocument<SchemaRegistry> =>
      createPageDocument({ ydoc: symbolYdoc, registry, symbolStore }),
  })
  const { referencedInRoom } = symbolRuntime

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

  function requireNodeType(nodeId: string) {
    const nodeMap = values.get(nodeId)
    if (!nodeMap) throw new Error(`Node "${nodeId}" not found`)
    return nodeMapType(nodeMap)
  }

  function validateMovedType(nodeId: string, parentId: string) {
    const nodeMap = values.get(nodeId)
    if (!nodeMap) return
    const movedNodeType = nodeMapType(nodeMap)
    if (movedNodeType !== NODE_TYPE_SLOT) {
      slotRules.validateAllowedType(parentId, movedNodeType)
    }
  }

  function requireSymbolRefId(refNodeId: string) {
    const refNodeMap = values.get(refNodeId)
    if (!refNodeMap) throw new Error(`Node "${refNodeId}" not found`)
    if (nodeMapType(refNodeMap) !== NODE_TYPE_SYMBOL_REF) {
      throw new Error(`Node "${refNodeId}" is not a symbol reference`)
    }
    const symId = symbolRefId(refNodeMap)
    if (!symId) throw new Error(`Node "${refNodeId}" has no symbolId`)
    return symId
  }

  const undoManager = new Y.UndoManager([structure, values, meta], {
    captureTimeout: 500,
    trackedOrigins: new Set([null, ySyncPluginKey]),
  })

  function placeRelativeTo(
    targetId: string,
    position: 'before' | 'after' | 'inside',
    slotName: string | undefined,
    createNode: (parentId: string) => string,
  ) {
    return ydoc.transact(() => {
      const tempParent =
        position === 'inside'
          ? slotRules.resolveInsideMoveTarget(targetId, slotName)
          : tree.getNodeParentFromKey(targetId)
      if (!tempParent) {
        throw new Error(`Target node "${targetId}" has no parent`)
      }
      const nodeId = createNode(tempParent)
      doc.moveNodeRelativeTo(nodeId, targetId, position, slotName)
      return nodeId
    })
  }

  const symbolFromNode = createSymbolFromNodeOps({
    ydoc,
    tree,
    values,
    symbols,
    placement,
    deleteNode: (nodeId) => doc.deleteNode(nodeId),
    validateAllowedType: slotRules.validateAllowedType,
  })

  const doc = {
    tree,
    ydoc,
    registry,
    undoManager,
    documentId: selfDocumentId,
    /** Cached reads are stale inside an open transaction. */
    references: createReferenceIndex({ values, meta }),

    getName() {
      const value = meta.get('name')
      return typeof value === 'string' ? value : null
    },

    setName(name: string) {
      meta.set('name', name)
    },

    getDocType() {
      return currentDocType()
    },

    /** Root `allowedTypes` of this document's type as type strings, or null when unrestricted. */
    getRootAllowedTypes() {
      return resolveRootConstraint()?.allowed ?? null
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
     * Non-throwing predicate mirroring the `allowedTypes` validation used by
     * {@link moveNodeRelativeTo} / {@link addNodeRelativeTo} — a `true` result
     * guarantees the corresponding move/add will not throw on type
     * validation. `targetId` may be a node id or a slot id
     * (`${nodeId}:${slotName}`). `inside` drops on the root are checked
     * against the document type's `allowedTypes`.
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
            ? slotRules.resolveInsideMoveTarget(targetId, slotName)
            : tree.getNodeParentFromKey(targetId)
        return parentId
          ? slotRules.isChildTypeAllowed(parentId, childType)
          : false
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
     *
     * `defaultSlots` replaces the schema's own seeding for this node — `{}`
     * creates every declared slot empty.
     */
    addNode<TType extends ComponentType>(
      parentId: string,
      type: TType,
      props?: Partial<InputPropsForType<TRegistry, TType>>,
      defaultSlots?: Record<string, DefaultSlotChild[]>,
    ) {
      return ydoc.transact(() => {
        return addNodeInternal(parentId, type, props ?? {}, defaultSlots)
      })
    },

    getRichTextFragment(nodeId: string, fieldPath: string) {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const propsMap = nodeMapProps(nodeMap)
      if (!propsMap) return null

      const resolved = resolveYjsFieldPath(propsMap, fieldPath)
      return resolved instanceof Y.XmlFragment ? resolved : null
    },

    /**
     * Read a single prop value at a dot-separated field path.
     */
    getNodeField(nodeId: string, fieldPath: string): unknown {
      const props = doc.getNodeProps(nodeId)
      return props ? get(props, fieldPath) : undefined
    },

    /**
     * Write a single prop value at a dot-separated field path, creating
     * missing intermediate objects like the sidebar form does.
     */
    setNodeField(nodeId: string, fieldPath: string, value: unknown) {
      const props = doc.getNodeProps(nodeId)
      if (!props) return
      set(props, fieldPath, value)
    },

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
     * Move a node relative to a target node. `targetId` can be a node ID or
     * a slot ID (`${nodeId}:${slotName}`).
     * - 'inside': last child of target (or into slot, if `slotName` given)
     * - 'before' / 'after': same parent as target
     */
    moveNodeRelativeTo(
      nodeId: string,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      if (position === 'inside') {
        const moveTargetId = slotRules.resolveInsideMoveTarget(
          targetId,
          slotName,
        )
        validateMovedType(nodeId, moveTargetId)
        placement.moveNode(nodeId, moveTargetId)
        return
      }

      if (nodeId === targetId) return

      const targetParent = tree.getNodeParentFromKey(targetId)
      if (!targetParent) return

      validateMovedType(nodeId, targetParent)

      ydoc.transact(() => {
        placement.moveNode(nodeId, targetParent)

        const siblings = tree.getNodeChildrenFromKey(targetParent)
        const targetIndex = siblings.indexOf(targetId)

        if (targetIndex === -1) return

        const newIndex = position === 'before' ? targetIndex : targetIndex + 1
        placement.moveNode(nodeId, targetParent, newIndex)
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

        const newNodeId = cloneSubtree(nodes, nodeId, nodes, parentId)
        tree.setNodeAfter(newNodeId, nodeId)

        return newNodeId
      })
    },

    /** The node and its descendants as a standalone snapshot, e.g. for the clipboard. */
    copyNode(nodeId: string) {
      if (requireNodeType(nodeId) === NODE_TYPE_SLOT) {
        throw new Error('Cannot copy a slot node')
      }
      return encodeNodeSnapshot(tree, values, nodeId)
    },

    /** Whether {@link pasteNode} accepts `snapshot` relative to `targetId`. */
    canPasteNode(
      snapshot: NodeSnapshot,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      return (
        isSnapshotCompatible(snapshot, registry, selfDocumentId) &&
        doc.canDropType(snapshot.rootType, targetId, position, slotName)
      )
    },

    /** Inserts a copy of `snapshot` with fresh ids; `inside` the root appends at the top level. */
    pasteNode(
      snapshot: NodeSnapshot,
      targetId: string,
      position: 'before' | 'after' | 'inside',
      slotName?: string,
    ) {
      if (!doc.canPasteNode(snapshot, targetId, position, slotName)) {
        throw new Error(
          `Cannot paste "${snapshot.rootType}" ${position} "${targetId}"`,
        )
      }
      return placeRelativeTo(targetId, position, slotName, (parentId) =>
        cloneSubtree(snapshot, snapshot.rootId, nodes, parentId),
      )
    },

    addSymbolRef(parentId: string, symbolId: string, name?: string) {
      return ydoc.transact(() => {
        if (symbolId === selfDocumentId) {
          throw new Error('Cannot reference a symbol within itself')
        }

        slotRules.validateAllowedType(parentId, NODE_TYPE_SYMBOL_REF)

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

    prepareSymbolFromNode(nodeId: string) {
      return symbolFromNode.prepare(nodeId)
    },

    commitPreparedSymbol(
      nodeId: string,
      prepared: PreparedSymbol,
      name?: string,
    ) {
      return symbolFromNode.commit(nodeId, prepared, name)
    },

    createSymbolFromNode(nodeId: string) {
      const prepared = symbolFromNode.prepare(nodeId)
      const refNodeId = symbolFromNode.commit(nodeId, prepared)
      if (refNodeId === null) {
        throw new Error(`Node "${nodeId}" has no parent`)
      }
      return {
        symbolId: prepared.symbolId,
        refNodeId,
        symbolDoc: prepared.symbolDoc,
      }
    },

    unlinkSymbol(refNodeId: string) {
      return ydoc.transact(() => {
        const symId = requireSymbolRefId(refNodeId)
        const symbolYdoc = symbols.get(symId)
        if (!symbolYdoc) throw new Error(`Symbol "${symId}" not found`)

        const symbol = openNodeTree(symbolYdoc)

        const position = placement.captureNodePosition(refNodeId)
        if (!position) throw new Error(`Node "${refNodeId}" has no parent`)

        const symbolRootChildren = symbol.tree.getNodeChildrenFromKey('root')
        if (symbolRootChildren.length === 0)
          throw new Error(`Symbol "${symId}" has no content`)

        for (const childId of symbolRootChildren) {
          const childMap = symbol.values.get(childId)
          if (!childMap) continue
          slotRules.validateAllowedType(
            position.parentId,
            nodeMapType(childMap),
          )
        }

        this.deleteNode(refNodeId)

        const newNodeIds: string[] = []

        for (const childId of symbolRootChildren) {
          const newId = cloneSubtree(symbol, childId, nodes, position.parentId)

          if (newNodeIds.length === 0) {
            placement.restoreNodePosition(newId, position)
          } else {
            tree.setNodeAfter(newId, newNodeIds.at(-1)!)
          }

          newNodeIds.push(newId)
        }

        return newNodeIds
      })
    },

    canCreateSymbolFromNode(nodeId: string) {
      const nodeType = this.getNodeType(nodeId)
      if (
        !nodeType ||
        nodeType === NODE_TYPE_SLOT ||
        nodeType === NODE_TYPE_SYMBOL_REF
      ) {
        return false
      }
      return this.canDropType(NODE_TYPE_SYMBOL_REF, nodeId, 'before')
    },

    /**
     * Whether `unlinkSymbol` would succeed: the referenced symbol is loaded,
     * has content, and every root child type is allowed at the ref's parent.
     */
    canUnlinkSymbol(refNodeId: string) {
      const symId = this.getSymbolRefId(refNodeId)
      if (!symId) return false
      const parentId = tree.getNodeParentFromKey(refNodeId)
      if (!parentId) return false
      const symbolPageDoc = this.getSymbolPageDoc(symId)
      if (!symbolPageDoc) return false
      const childIds = symbolPageDoc.getChildren('root')
      if (childIds.length === 0) return false
      return childIds.every((childId) => {
        const childType = symbolPageDoc.getNodeType(childId)
        return (
          childType !== null &&
          slotRules.isChildTypeAllowed(parentId, childType)
        )
      })
    },

    removeSymbolRefs(symbolId: string) {
      const key = referenceKey('symbol', symbolId)
      return ydoc.transact(() => {
        const targets = this.references.scan(key)
        for (const nodeId of targets) this.deleteNode(nodeId)
        if (symbols.has(symbolId) && !referencedInRoom(key)) {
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

    symbolDocs() {
      return [...symbolPageDocs.values()]
    },

    findSymbolPageDoc(symbolId: string) {
      const root = symbolStore.rootDoc
      if (root && symbolId === root.documentId) return root
      return symbolPageDocs.get(symbolId) ?? null
    },

    onSymbolDocReady(callback: (symbolId: string) => void) {
      readyListeners.add(callback)
    },

    offSymbolDocReady(callback: (symbolId: string) => void) {
      readyListeners.delete(callback)
    },

    onSymbolRemoved(callback: (symbolId: string) => void) {
      removedListeners.add(callback)
    },

    offSymbolRemoved(callback: (symbolId: string) => void) {
      removedListeners.delete(callback)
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

  symbolRuntime.attachRootDoc(doc)

  return doc
}

/**
 * The document plus every symbol document under it. A free function because a
 * member returning `[doc, …]` would make the literal's own type circular.
 */
export function allDocsOf(doc: PageDocument<SchemaRegistry>) {
  return [doc, ...doc.symbolDocs()]
}

export type PageDocument<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocument<TRegistry>
>
