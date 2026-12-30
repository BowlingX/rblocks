'use client'

import { useMemo } from 'react'

import { showSelectedAssetCaption } from '@rblocks/core/internal/tiptap/extensions/selected-asset-node.js'

import type { MessageHandlers } from '#transport'

import { useBridgeHandlers, useEditHandlers } from '#bridge'
import { type NativeMessages, type PayloadOutput, type Rect } from '#protocol'

import type { ActiveEditor } from './richtext-store.js'

import { editAsset } from './asset-blocks.js'
import { addBlock, previewResize, runTable } from './block-inserts.js'
import { selectionRect } from './selection-rect.js'
import { runTool, selectLink } from './tool-model.js'

type Handlers = MessageHandlers<NativeMessages>

type ActivateRequest = PayloadOutput<NativeMessages, 'richtext.activate'>

/** How a surface reaches the field it edits, starts and ends editing, and where the field sits in the world. */
export interface RichtextHost {
  /** The field being edited once its editor mounted; null while none is. */
  active: () => ActiveEditor | null
  /** Answers `richtext.activate`, true when the field is then edited; a surface without it does not answer. */
  activate?: (request: ActivateRequest) => boolean
  deactivate: () => void
  /** A rect in the edited field's document in world coordinates; null when it is not placed. */
  project: (rect: Rect) => Rect | null
}

function onActive(host: RichtextHost, edit: (active: ActiveEditor) => boolean) {
  const active = host.active()
  return { ran: active ? edit(active) : false }
}

function linkSelection(host: RichtextHost) {
  const active = host.active()
  if (!active) return { rect: null }
  selectLink(active.editor)
  return { rect: host.project(selectionRect(active.editor)) }
}

/** Answers native's richtext messages for the field the surface edits; activating and commands are refused while editing is off. */
export function useRichtextBridge(host: RichtextHost) {
  const edits = useMemo<Handlers>(() => {
    const { activate } = host
    return {
      ...(activate && {
        'richtext.activate': (request: ActivateRequest) => ({
          ran: activate(request),
        }),
      }),
      'richtext.command': ({ command }) =>
        onActive(host, ({ editor }) => runTool(editor, command)),
      'richtext.table': (request) =>
        onActive(host, ({ editor }) => runTable(editor, request)),
      'richtext.previewColumn': (request) =>
        onActive(host, ({ editor }) => previewResize(editor, request)),
      'richtext.insertBlock': (request) =>
        onActive(host, ({ editor, field }) => addBlock(editor, field, request)),
      'richtext.editAsset': (request) =>
        onActive(host, ({ editor, field }) =>
          editAsset(editor, field, request),
        ),
      'richtext.assetCaption': ({ shown }) =>
        onActive(host, ({ editor }) => showSelectedAssetCaption(editor, shown)),
    }
  }, [host])
  useEditHandlers(edits)
  const handlers = useMemo<Handlers>(
    () => ({
      'richtext.selectLink': () => linkSelection(host),
      'richtext.deactivate': () => host.deactivate(),
    }),
    [host],
  )
  useBridgeHandlers(handlers)
}
