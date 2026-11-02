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
import { undoableEdit } from '#cms/document.js'
import { nudgeLayout } from '#frame/iframe-observer.js'
import { ownValue } from '#utils/own-value.js'

import type {
  NodeOverlayAction,
  NodeOverlayControls,
  SpacingKnobBinding,
} from './types.js'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import { createKnobBinding } from './knob-binding.js'
import { useCopyRenderErrorAction } from './use-copy-render-error-action.js'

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
  return ownValue(doc?.registry, node.type)
}

function disabledSignatureFor(
  actions: readonly ErasedAction[],
  props: Record<string, unknown> | null | undefined,
  api: EditorApiMethods,
) {
  return actions
    .map((action) => (props && action.disabled?.(props, api) ? '1' : '0'))
    .join('')
}

function hasDynamicIcons(actions: readonly ErasedAction[]) {
  return actions.some((action) => typeof action.icon === 'function')
}

function buildActions(
  actions: readonly ErasedAction[],
  signature: string,
  runAction: (action: ErasedAction) => void,
): NodeOverlayAction[] {
  return actions.map((action, index) => ({
    id: action.id,
    label: action.label,
    icon: typeof action.icon === 'function' ? undefined : action.icon,
    disabled: signature[index] === '1',
    run: () => runAction(action),
  }))
}

function withDynamicIcons(
  base: NodeOverlayAction[],
  sources: readonly ErasedAction[],
  node: NodeData,
  api: EditorApiMethods,
): NodeOverlayAction[] {
  const props = node.props
  if (!props) return base
  return base.map((action, index) => {
    const icon = sources[index]?.icon
    return typeof icon === 'function'
      ? { ...action, icon: icon(props, api) }
      : action
  })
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

const NO_ACTIONS: readonly ErasedAction[] = []
const NO_API: EditorApiMethods = {}

function useEditorApi(nodeId: string | null) {
  const store = useEditorStoreApi()
  const version = useEditorStore((state) => state.editorApiVersion)
  return useMemo(
    () => ({
      api: nodeId ? store.getState().getEditorApiFanout(nodeId) : NO_API,
      version,
    }),
    [store, nodeId, version],
  )
}

function useRunAction(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  nodeId: string | null,
  iframeId: string | null,
) {
  const store = useEditorStoreApi()

  return useCallback(
    (action: ErasedAction) => {
      if (!doc || !nodeId) return
      const writable = doc.getNodeProps(nodeId)
      if (!writable) return
      undoableEdit(doc, () =>
        doc.ydoc.transact(() => {
          action.run({
            props: writable,
            api: store.getState().getEditorApiFanout(nodeId),
          })
        }),
      )
      if (iframeId) nudgeLayout(iframeId)
    },
    [doc, nodeId, iframeId, store],
  )
}

export function useNodeOverlayControls(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  nodeId: string | null,
  iframeId: string | null,
): NodeOverlayControls {
  const node = useNode(doc, nodeId)
  const schema = resolveSchema(doc, node)
  const editorActions = schema?.editor?.actions ?? NO_ACTIONS
  const editorApi = useEditorApi(nodeId)
  const runAction = useRunAction(doc, nodeId, iframeId)
  const disabledSignature = disabledSignatureFor(
    editorActions,
    node?.props,
    editorApi.api,
  )

  const staticActions = useMemo<NodeOverlayAction[]>(
    () => buildActions(editorActions, disabledSignature, runAction),
    [editorActions, disabledSignature, runAction],
  )

  const schemaActions = useMemo<NodeOverlayAction[]>(
    () =>
      node && hasDynamicIcons(editorActions)
        ? withDynamicIcons(staticActions, editorActions, node, editorApi.api)
        : staticActions,
    [node, editorActions, staticActions, editorApi],
  )
  const copyRenderError = useCopyRenderErrorAction(nodeId)
  const actions = useMemo(
    () =>
      copyRenderError ? [...schemaActions, copyRenderError] : schemaActions,
    [schemaActions, copyRenderError],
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
