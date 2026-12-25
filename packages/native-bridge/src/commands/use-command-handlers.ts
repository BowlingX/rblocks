'use client'

import { useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import type { MessageHandlers } from '#transport'

import { useEditHandlers } from '#bridge'
import { type NativeMessages } from '#protocol'
import { useSelection } from '#selection'

import { pasteNode } from './node-clipboard.js'
import {
  duplicateNodes,
  moveNodes,
  moveNodesBy,
  removeNodes,
  stepHistory,
} from './node-edits.js'
import { insertNode } from './node-insert.js'
import { extractSymbol, placeSymbol, unlinkSymbol } from './node-symbol.js'

type Doc = PageDocument<SchemaRegistry>

/** Answers native's undo and redo. */
export function useHistoryHandlers(doc: Doc) {
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'history.undo': () => stepHistory(doc, 'undo'),
      'history.redo': () => stepHistory(doc, 'redo'),
    }),
    [doc],
  )
  useEditHandlers(handlers)
}

/** Answers native's node commands and undo and redo, each edit as one undo step. */
export function useCommandHandlers(doc: Doc) {
  const selection = useSelection()
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'node.remove': ({ nodeIds }) => removeNodes(doc, selection, nodeIds),
      'node.duplicate': ({ nodeIds }) =>
        duplicateNodes(doc, selection, nodeIds),
      'node.move': ({ nodeIds, target }) => {
        moveNodes(doc, nodeIds, target)
        return {}
      },
      'node.moveBy': ({ nodeIds, offset }) => moveNodesBy(doc, nodeIds, offset),
      'node.paste': ({ snapshot, nodeId }) =>
        pasteNode(doc, selection, snapshot, nodeId),
      'node.insert': ({ content, target }) =>
        insertNode(doc, selection, content, target),
      'symbol.extract': ({ nodeId }) => extractSymbol(doc, nodeId),
      'symbol.place': ({ nodeId, ...symbol }) =>
        placeSymbol(doc, selection, nodeId, symbol),
      'symbol.unlink': ({ nodeId }) => unlinkSymbol(doc, selection, nodeId),
    }),
    [doc, selection],
  )
  useEditHandlers(handlers)
  useHistoryHandlers(doc)
}
