import type { DefaultSlotChild } from '#schema'

import type { PageDocumentContext } from './page-document-context.js'

import { nodeMapType } from './node-map.js'
import {
  type NodeSnapshot,
  encodeNodeSnapshot,
  isSnapshotCompatible,
} from './node-snapshot.js'
import { cloneSubtree } from './remap-subtree.js'
import {
  type InputPropsForType,
  NODE_TYPE_SLOT,
  type SchemaRegistry,
  type SlotNamesOf,
} from './types.js'

export type RelativePosition = 'before' | 'after' | 'inside'

type Context = PageDocumentContext<SchemaRegistry>

function nodeTypeOf({ values }: Context, nodeId: string) {
  const nodeMap = values.get(nodeId)
  return nodeMap ? nodeMapType(nodeMap) : undefined
}

function isSlotNode(ctx: Context, nodeId: string) {
  return nodeTypeOf(ctx, nodeId) === NODE_TYPE_SLOT
}

function placementParent(
  ctx: Context,
  targetId: string,
  position: RelativePosition,
  slotName: string | undefined,
) {
  const { slotRules, tree } = ctx
  if (position === 'inside') {
    return slotRules.resolveInsideMoveTarget(targetId, slotName)
  }
  if (isSlotNode(ctx, targetId)) {
    throw new Error('Cannot place a node beside a slot node')
  }
  return tree.getNodeParentFromKey(targetId)
}

function moveRelativeTo(
  ctx: Context,
  nodeId: string,
  targetId: string,
  position: RelativePosition,
  slotName: string | undefined,
) {
  const { ydoc, tree, slotRules, placement } = ctx
  const movedType = nodeTypeOf(ctx, nodeId)
  if (movedType === NODE_TYPE_SLOT) throw new Error('Cannot move a slot node')
  if (position !== 'inside' && nodeId === targetId) return

  const targetParent = placementParent(ctx, targetId, position, slotName)
  if (!targetParent) return
  if (movedType) slotRules.validateAllowedType(targetParent, movedType)

  if (position === 'inside') {
    placement.moveNode(nodeId, targetParent)
    return
  }
  ydoc.transact(() => {
    placement.moveNode(nodeId, targetParent)
    const targetIndex = tree
      .getNodeChildrenFromKey(targetParent)
      .indexOf(targetId)
    if (targetIndex === -1) return
    const newIndex = position === 'before' ? targetIndex : targetIndex + 1
    placement.moveNode(nodeId, targetParent, newIndex)
  })
}

export function isTypeDroppable(
  ctx: Context,
  childType: string,
  targetId: string,
  position: RelativePosition,
  slotName?: string,
) {
  try {
    const parentId = placementParent(ctx, targetId, position, slotName)
    return parentId
      ? ctx.slotRules.isChildTypeAllowed(parentId, childType)
      : false
  } catch {
    return false
  }
}

export function createPlacementOps<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
) {
  return {
    /**
     * Non-throwing predicate mirroring the `allowedTypes` validation used by
     * {@link moveNodeRelativeTo} / {@link addNodeRelativeTo}; a `true` result
     * guarantees the corresponding move/add will not throw on type
     * validation. `targetId` may be a node id or a slot id
     * (`${nodeId}:${slotName}`). `inside` drops on the root are checked
     * against the document type's `allowedTypes`.
     */
    canDropType(
      childType: string,
      targetId: string,
      position: RelativePosition,
      slotName?: string,
    ) {
      return isTypeDroppable(ctx, childType, targetId, position, slotName)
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
      position: RelativePosition,
      slotName?: string,
    ) {
      moveRelativeTo(ctx, nodeId, targetId, position, slotName)
    },
  }
}

/** Creates a node under the target's parent (or slot) and moves it into place. */
export function placeRelativeTo(
  ctx: Context,
  targetId: string,
  position: RelativePosition,
  slotName: string | undefined,
  createNode: (parentId: string) => string,
) {
  return ctx.ydoc.transact(() => {
    const tempParent = placementParent(ctx, targetId, position, slotName)
    if (!tempParent) {
      throw new Error(`Target node "${targetId}" has no parent`)
    }
    const nodeId = createNode(tempParent)
    moveRelativeTo(ctx, nodeId, targetId, position, slotName)
    return nodeId
  })
}

export function createInsertOps<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
) {
  type ComponentType = keyof TRegistry & string
  const { ydoc, addNodeInternal } = ctx

  return {
    /**
     * Add a new node. The `parentId` can be `'root'`, a node ID, or a
     * slot ID using the `${nodeId}:${slotName}` convention.
     *
     * `defaultSlots` replaces the schema's own seeding for this node; `{}`
     * creates every declared slot empty.
     */
    addNode<TType extends ComponentType>(
      parentId: string,
      type: TType,
      props?: Partial<InputPropsForType<TRegistry, TType>>,
      defaultSlots?: Record<string, DefaultSlotChild[]>,
    ) {
      return ydoc.transact(() =>
        addNodeInternal(parentId, type, props ?? {}, defaultSlots),
      )
    },

    /**
     * Add a node relative to `targetId` (node ID or `${nodeId}:${slotName}`).
     * The `slotName` is only used when position is `'inside'`.
     */
    addNodeRelativeTo<TType extends ComponentType>(
      targetId: string,
      position: RelativePosition,
      type: TType,
      props?: Partial<InputPropsForType<TRegistry, TType>>,
      slotName?: SlotNamesOf<TRegistry, ComponentType> | (string & {}),
    ) {
      return placeRelativeTo(ctx, targetId, position, slotName, (parentId) =>
        addNodeInternal(parentId, type, props ?? {}),
      )
    },
  }
}

function requireNodeType(ctx: Context, nodeId: string) {
  const type = nodeTypeOf(ctx, nodeId)
  if (!type) throw new Error(`Node "${nodeId}" not found`)
  return type
}

export function deleteSubtree({ ydoc, tree }: Context, nodeId: string) {
  ydoc.transact(() => {
    tree.deleteNodeAndDescendants(nodeId)
  })
}

export function createStructureOps<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
) {
  const { ydoc, tree, values, nodes } = ctx

  return {
    deleteNode(nodeId: string) {
      if (isSlotNode(ctx, nodeId)) throw new Error('Cannot delete a slot node')
      deleteSubtree(ctx, nodeId)
    },

    duplicateNode(nodeId: string) {
      return ydoc.transact(() => {
        if (requireNodeType(ctx, nodeId) === NODE_TYPE_SLOT) {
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
      if (requireNodeType(ctx, nodeId) === NODE_TYPE_SLOT) {
        throw new Error('Cannot copy a slot node')
      }
      return encodeNodeSnapshot(tree, values, nodeId)
    },
  }
}

export function createPasteOps<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
) {
  const { registry, selfDocumentId, nodes } = ctx

  function canPasteNode(
    snapshot: NodeSnapshot,
    targetId: string,
    position: RelativePosition,
    slotName?: string,
  ) {
    return (
      isSnapshotCompatible(snapshot, registry, selfDocumentId) &&
      isTypeDroppable(ctx, snapshot.rootType, targetId, position, slotName)
    )
  }

  return {
    /** Whether {@link pasteNode} accepts `snapshot` relative to `targetId`. */
    canPasteNode,

    /** Inserts a copy of `snapshot` with fresh ids; `inside` the root appends at the top level. */
    pasteNode(
      snapshot: NodeSnapshot,
      targetId: string,
      position: RelativePosition,
      slotName?: string,
    ) {
      if (!canPasteNode(snapshot, targetId, position, slotName)) {
        throw new Error(
          `Cannot paste "${snapshot.rootType}" ${position} "${targetId}"`,
        )
      }
      return placeRelativeTo(ctx, targetId, position, slotName, (parentId) =>
        cloneSubtree(snapshot, snapshot.rootId, nodes, parentId),
      )
    },
  }
}
