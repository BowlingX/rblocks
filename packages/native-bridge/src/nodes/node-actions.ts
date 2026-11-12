import type { ReactNode } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { EditorAction, EditorApiMethods } from '@rblocks/core/schema'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { Graphic, NodeAction, SelectedNode } from '#protocol'

import { editAsOne, selectableParentOf } from '#commands'
import { graphicOf } from '#render'

import type { EditorApis } from './editor-apis.js'

type Doc = PageDocument<SchemaRegistry>
type Props = Record<string, unknown>
type ErasedAction = EditorAction<Props, EditorApiMethods>

const NO_ACTIONS: readonly ErasedAction[] = []
const staticIcons = new WeakMap<ErasedAction, Promise<Graphic | null>>()

function editorActionsOf(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  if (type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) {
    return NO_ACTIONS
  }
  const actions = ownValue(doc.registry, type)?.editor?.actions as
    | readonly ErasedAction[]
    | undefined
  return actions ?? NO_ACTIONS
}

function graphicIn(icon: ReactNode) {
  return icon == null ? null : graphicOf(icon)
}

function iconOf(action: ErasedAction, props: Props, api: EditorApiMethods) {
  const { icon } = action
  if (typeof icon === 'function') return graphicIn(icon(props, api))
  let graphic = staticIcons.get(action)
  if (!graphic) {
    graphic = Promise.resolve(graphicIn(icon))
    staticIcons.set(action, graphic)
  }
  return graphic
}

async function nodeActionOf(
  action: ErasedAction,
  props: Props,
  api: EditorApiMethods,
): Promise<NodeAction> {
  return {
    id: action.id,
    label: action.label,
    icon: await iconOf(action, props, api),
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
  editAsOne(doc, () => action.run({ props, api }))
  apis.changed()
  return { ran: true }
}
