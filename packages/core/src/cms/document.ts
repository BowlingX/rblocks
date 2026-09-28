export {
  replacePageDocContent,
  restorePageContent,
} from './document/content.js'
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
  type NodeSnapshot,
  decodeNodeSnapshot,
  isSnapshotCompatible,
} from './document/node-snapshot.js'
export { reachableComponentTypes } from './document/reachable-types.js'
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
