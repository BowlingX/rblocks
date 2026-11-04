'use client'

import { useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { showSelectedAssetCaption } from '@rblocks/core/internal/tiptap/extensions/selected-asset-node.js'

import type { MessageHandlers } from '#transport'

import { useBridgeHandlers, useEditHandlers } from '#bridge'
import { type NativeMessages, type PayloadOutput, type Rect } from '#protocol'

import { editAsset, insertAsset } from './asset-blocks.js'
import { useRichtext } from './richtext-context.js'
import {
  activeField,
  type FieldKey,
  type RichtextStore,
} from './richtext-store.js'
import { selectionRect } from './selection-rect.js'
import { runTool, selectLink } from './tool-model.js'

type Handlers = MessageHandlers<NativeMessages>

type ActivateRequest = PayloadOutput<NativeMessages, 'richtext.activate'>

type InitialSelection = ActivateRequest['initialSelection']

type Doc = PageDocument<SchemaRegistry>

/** How a surface starts and ends editing its fields and where their documents sit in the web view. */
export interface RichtextHost {
  /** Edits a field, by its `data-richtext-field` path, at `initialSelection` in web view coordinates; false when it cannot be edited in place. */
  activate: (field: FieldKey, initialSelection: InitialSelection) => boolean
  deactivate: () => void
  /** A rect in the edited field's document in web view coordinates; null when it is not placed. */
  project: (rect: Rect) => Rect | null
}

type ActiveField = NonNullable<ReturnType<typeof activeField>>

function onActive(
  store: RichtextStore,
  edit: (active: ActiveField) => boolean,
) {
  const active = activeField(store)
  return { ran: active ? edit(active) : false }
}

function linkSelection(store: RichtextStore, host: RichtextHost) {
  const active = activeField(store)
  if (!active) return { rect: null }
  selectLink(active.editor)
  return { rect: host.project(selectionRect(active.editor)) }
}

function activateField(
  doc: Doc,
  host: RichtextHost,
  { nodeId, fieldPath, initialSelection }: ActivateRequest,
) {
  const domPath = fieldDomPath(doc, nodeId, fieldPath)
  return {
    ran:
      domPath !== null &&
      host.activate({ nodeId, fieldPath: domPath }, initialSelection),
  }
}

/** Answers native's richtext messages for the field the surface edits, turning native's index paths into the `data-richtext-field` paths the page edits by; activating and commands are refused while editing is off. */
export function useRichtextBridge(doc: Doc, host: RichtextHost) {
  const store = useRichtext()
  const edits = useMemo<Handlers>(
    () => ({
      'richtext.activate': (request) => activateField(doc, host, request),
      'richtext.command': ({ command }) =>
        onActive(store, ({ editor }) => runTool(editor, command)),
      'richtext.insertAsset': (request) =>
        onActive(store, ({ editor, assets }) =>
          insertAsset(editor, assets, request),
        ),
      'richtext.editAsset': (request) =>
        onActive(store, ({ editor, assets }) =>
          editAsset(editor, assets, request),
        ),
      'richtext.assetCaption': ({ shown }) =>
        onActive(store, ({ editor }) =>
          showSelectedAssetCaption(editor, shown),
        ),
    }),
    [doc, store, host],
  )
  useEditHandlers(edits)
  const handlers = useMemo<Handlers>(
    () => ({
      'richtext.selectLink': () => linkSelection(store, host),
      'richtext.deactivate': () => host.deactivate(),
    }),
    [store, host],
  )
  useBridgeHandlers(handlers)
}
