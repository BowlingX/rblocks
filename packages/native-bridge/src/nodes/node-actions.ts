import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { EditorAction, EditorApiMethods } from '@rblocks/core/schema'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { undoableEdit } from '@rblocks/core/cms/document.js'

import type { NodeAction, SelectedNode } from '#protocol'

import { selectableParentOf } from '#commands'
import { graphicOf } from '#render'

import type { EditorApis } from './editor-apis.js'

type Doc = PageDocument<SchemaRegistry>
type Props = Record<string, unknown>
type ErasedAction = EditorAction<Props, EditorApiMethods>

const NO_ACTIONS: readonly ErasedAction[] = []

/** The editor actions of the component `nodeId`, as its schema lists them; none for slots, symbols or a missing node. */
export function editorActionsOf(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  if (!type || type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) {
    return NO_ACTIONS
  }
  const schema = Object.hasOwn(doc.registry, type)
    ? doc.registry[type]
    : undefined
  return (
    (schema?.editor?.actions as readonly ErasedAction[] | undefined) ??
    NO_ACTIONS
  )
}

async function nodeActionOf(
  action: ErasedAction,
  props: Readonly<Props>,
  api: EditorApiMethods,
): Promise<NodeAction> {
  const icon =
    typeof action.icon === 'function' ? action.icon(props, api) : action.icon
  return {
    id: action.id,
    label: action.label,
    icon: icon == null ? null : await graphicOf(icon),
    disabled: action.disabled?.(props, api) ?? false,
  }
}

/** What the toolbar of the selected component `nodeId` shows; null once the node is gone. */
export async function selectedNodeOf(
  doc: Doc,
  apis: EditorApis,
  nodeId: string,
): Promise<SelectedNode | null> {
  const props = doc.getNodeProps(nodeId) as Props | null
  if (!props) return null
  const api = apis.of(nodeId)
  return {
    nodeId,
    parentId: selectableParentOf(doc, nodeId),
    actions: await Promise.all(
      editorActionsOf(doc, nodeId).map((action) =>
        nodeActionOf(action, props, api),
      ),
    ),
  }
}

/** Runs the action `actionId` of the component `nodeId` as one undo step, unless the node lacks it or it is disabled. */
export function runNodeAction(
  doc: Doc,
  apis: EditorApis,
  nodeId: string,
  actionId: string,
) {
  const action = editorActionsOf(doc, nodeId).find(({ id }) => id === actionId)
  const props = doc.getNodeProps(nodeId) as Props | null
  const api = apis.of(nodeId)
  if (!action || !props || action.disabled?.(props, api)) return { ran: false }
  undoableEdit(doc, () => doc.ydoc.transact(() => action.run({ props, api })))
  apis.changed()
  return { ran: true }
}
