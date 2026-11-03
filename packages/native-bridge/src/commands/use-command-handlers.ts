'use client'

import { useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import type { MessageHandlers } from '#transport'

import { useEditHandlers } from '#bridge'
import { type NativeMessages } from '#protocol'
import { useSelection } from '#selection'

import {
  duplicateNode,
  moveNodeBy,
  moveNodes,
  removeNode,
  stepHistory,
} from './node-edits.js'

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
      'node.remove': ({ nodeId }) => removeNode(doc, selection, nodeId),
      'node.duplicate': ({ nodeId }) => duplicateNode(doc, selection, nodeId),
      'node.move': ({ nodeId, target }) => {
        moveNodes(doc, [nodeId], target)
        return {}
      },
      'node.moveBy': ({ nodeId, offset }) => moveNodeBy(doc, nodeId, offset),
    }),
    [doc, selection],
  )
  useEditHandlers(handlers)
  useHistoryHandlers(doc)
}
