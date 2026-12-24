import type { ReactNode } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { EditorAction, EditorApiMethods } from '@rblocks/core/schema'

import type { Graphic, NodeAction, SelectedNode } from '#protocol'

import { editAsOne, insertsAfter, selectableParentOf } from '#commands'
import { graphicOf } from '#render'

import type { EditorApis } from './editor-apis.js'

import { componentSchemaOf } from './component-schema.js'
import { knobBindingsOf, spacingKnobOf } from './node-knobs.js'

type Doc = PageDocument<SchemaRegistry>
type Props = Record<string, unknown>
type ErasedAction = EditorAction<Props, EditorApiMethods>

const NO_ACTIONS: readonly ErasedAction[] = []
const staticIcons = new WeakMap<ErasedAction, Promise<Graphic | null>>()

function editorActionsOf(doc: Doc, nodeId: string) {
  const actions = componentSchemaOf(doc, nodeId)?.editor?.actions as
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
    graphic.catch(() => staticIcons.delete(action))
  }
  return graphic
}

async function nodeActionOf(
  action: ErasedAction,
  props: Props,
  api: EditorApiMethods,
): Promise<NodeAction> {
  const { id, label } = action
  try {
    return {
      id,
      label,
      icon: await iconOf(action, props, api),
      disabled: action.disabled?.(props, api) ?? false,
    }
  } catch {
    return { id, label, icon: null, disabled: true }
  }
}

/** What the toolbar and knobs of the selected node `nodeId` show, and the symbol it shows, with an action whose state fails disabled; null once the node is gone. */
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
    knobs: knobBindingsOf(doc, nodeId).map((knob) => spacingKnobOf(knob)),
    symbolId: doc.getSymbolRefId(nodeId),
    insertsAfter: insertsAfter(doc, nodeId),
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
