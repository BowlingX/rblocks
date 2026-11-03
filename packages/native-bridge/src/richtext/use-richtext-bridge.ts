'use client'

import { useMemo } from 'react'

import type { MessageHandlers } from '#transport'

import { useBridgeHandlers, useEditHandlers } from '#bridge'
import { type NativeMessages, type PayloadOutput, type Rect } from '#protocol'

import {
  activeField,
  type FieldKey,
  type RichtextStore,
} from './richtext-store.js'
import { selectionRect } from './selection-rect.js'
import { runTool, selectLink } from './tool-model.js'

type Handlers = MessageHandlers<NativeMessages>

type InitialSelection = PayloadOutput<
  NativeMessages,
  'richtext.activate'
>['initialSelection']

/** How a surface starts and ends editing its fields and where their documents sit in the web view. */
export interface RichtextHost {
  /** Edits a field at `initialSelection`, given in web view coordinates; false when it cannot be edited in place. */
  activate: (field: FieldKey, initialSelection: InitialSelection) => boolean
  deactivate: () => void
  /** A rect in the edited field's document in web view coordinates; null when it is not placed. */
  project: (rect: Rect) => Rect | null
}

function runCommand(
  store: RichtextStore,
  command: PayloadOutput<NativeMessages, 'richtext.command'>['command'],
) {
  const active = activeField(store)
  return { ran: active ? runTool(active.editor, command) : false }
}

function linkSelection(store: RichtextStore, host: RichtextHost) {
  const active = activeField(store)
  if (!active) return { rect: null }
  selectLink(active.editor)
  return { rect: host.project(selectionRect(active.editor)) }
}

/** Answers native's richtext messages for the field the surface edits; activating and commands are refused while editing is off. */
export function useRichtextBridge(store: RichtextStore, host: RichtextHost) {
  const edits = useMemo<Handlers>(
    () => ({
      'richtext.activate': ({ nodeId, fieldPath, initialSelection }) => ({
        ran: host.activate({ nodeId, fieldPath }, initialSelection),
      }),
      'richtext.command': ({ command }) => runCommand(store, command),
    }),
    [store, host],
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
