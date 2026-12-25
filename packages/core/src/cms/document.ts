export { replacePageDocContent } from './document/content.js'
export {
  createPageDocument,
  type PageDocument,
  type PageDocumentConfig,
} from './document/create-page-document.js'
export {
  type ValidateNodePropsResult,
  validateNodeProps,
} from './document/node-factory.js'
export {
  duplicateNodeCommand,
  insertNodeCommand,
  insertSymbolCommand,
  moveNodeByCommand,
  moveNodeCommand,
  moveNodesCommand,
  pasteNodeCommand,
  placeSymbolCommand,
  removeNodeCommand,
  renameNodeCommand,
  undoableEdit,
  unlinkSymbolCommand,
} from './document/node-commands.js'
export {
  firstChildOf,
  parentNodeOf,
  selectionAfterRemoval,
  siblingOf,
} from './document/node-relations.js'
export {
  type NodeSnapshot,
  decodeNodeSnapshot,
  decodeNodeSnapshotBase64,
  isSnapshotCompatible,
  pastePlacement,
} from './document/node-snapshot.js'
export { type NodeTarget, placementFor } from './document/node-target.js'
export {
  type OutlineDropTarget,
  type OutlineLabelKey,
  type OutlineLabelSource,
  type OutlineNode,
  type OutlineRow,
  canDropInside,
  canDropNodes,
  canDropOnNode,
  countComponents,
  dropTargetsFor,
  dropTargetsForNodes,
  isSelectableNode,
  outlineLabelKey,
  outlineNode,
  outlineRows,
} from './document/outline.js'
export type { RelativePosition } from './document/page-document-placement.js'
export { reachableComponentTypes } from './document/reachable-types.js'
export {
  decodeSymbolContent,
  encodeSymbolContent,
} from './document/symbol-content.js'
export type { PreparedSymbol } from './document/symbol-from-node.js'
export type { SymbolStore } from './document/symbol-runtime.js'
export {
  type ComponentNodeData,
  type InputPropsForType,
  type InternalNodeType,
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type SchemaRegistry,
  type SlotNamesOf,
  type SlotNodeData,
  type SymbolRefNodeData,
} from './document/types.js'
