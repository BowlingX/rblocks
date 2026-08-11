'use client'

import { useCallback, useMemo } from 'react'

import type {
  ComponentSchemaInput,
  EditorAction,
  EditorApiMethods,
} from '#schema'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PageDocument,
  type SchemaRegistry,
  useNode,
} from '#cms'

import type {
  NodeOverlayAction,
  NodeOverlayControls,
  SpacingKnobBinding,
} from './types.js'

import { useEditorStoreApi } from '../editor-store-context.js'
import { nudgeLayout } from '../iframe-observer.js'
import { createKnobBinding } from './knob-binding.js'

type ErasedAction = EditorAction<Record<string, unknown>, EditorApiMethods>

function resolveSchema(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  node: NodeData | null,
): ComponentSchemaInput | undefined {
  if (
    !node ||
    node.type === NODE_TYPE_SLOT ||
    node.type === NODE_TYPE_SYMBOL_REF
  ) {
    return undefined
  }
  return doc?.registry[node.type]
}

function disabledSignatureFor(
  actions: readonly ErasedAction[],
  props: Record<string, unknown> | null | undefined,
) {
  return actions
    .map((action) => (props && action.disabled?.(props) ? '1' : '0'))
    .join('')
}

function buildActions(
  actions: readonly ErasedAction[],
  signature: string,
  runAction: (action: ErasedAction) => void,
): NodeOverlayAction[] {
  return actions.map((action, index) => ({
    id: action.id,
    label: action.label,
    icon: action.icon,
    disabled: signature[index] === '1',
    run: () => runAction(action),
  }))
}

function buildKnobBindings(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  schema: ComponentSchemaInput,
): SpacingKnobBinding[] {
  const spacing = schema.editor?.spacing
  if (!spacing) return []
  const defaults = schema.defaultValues?.() as
    | Record<string, unknown>
    | undefined
  return spacing.map((knob) =>
    createKnobBinding(doc, nodeId, schema, knob, defaults),
  )
}

export function useNodeOverlayControls(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  nodeId: string | null,
  iframeId: string | null,
): NodeOverlayControls {
  const store = useEditorStoreApi()
  const node = useNode(doc, nodeId)
  const schema = resolveSchema(doc, node)
  const editor = schema?.editor
  const editorActions = editor?.actions ?? []

  const runAction = useCallback(
    (action: ErasedAction) => {
      if (!doc || !nodeId) return
      const writable = doc.getNodeProps(nodeId)
      if (!writable) return
      doc.undoManager.stopCapturing()
      doc.ydoc.transact(() => {
        action.run({
          props: writable,
          api: store.getState().getEditorApiFanout(nodeId),
        })
      })
      if (iframeId) nudgeLayout(iframeId)
    },
    [doc, nodeId, iframeId, store],
  )

  const disabledSignature = disabledSignatureFor(editorActions, node?.props)

  const actions = useMemo<NodeOverlayAction[]>(
    () => buildActions(editor?.actions ?? [], disabledSignature, runAction),
    [editor, disabledSignature, runAction],
  )

  const knobs = useMemo<SpacingKnobBinding[]>(
    () =>
      doc && nodeId && schema ? buildKnobBindings(doc, nodeId, schema) : [],
    [doc, nodeId, schema],
  )

  return useMemo(
    () => ({
      actions,
      knobs,
      nodeLabel: schema?.displayLabel ?? schema?.type,
    }),
    [actions, knobs, schema],
  )
}
