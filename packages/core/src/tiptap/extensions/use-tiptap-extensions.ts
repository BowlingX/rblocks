'use client'

import { useMemo } from 'react'

import type { Extensions } from '@tiptap/core'
import type * as Y from 'yjs'

import { Collaboration } from '@tiptap/extension-collaboration'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import { useOptionalHocuspocusProvider } from '#sync'

import {
  renderCollabCaret,
  renderCollabSelection,
  SESSION_COLOR,
} from './collaboration-caret.js'
import { type BuildExtensionsOptions, buildExtensions } from './extensions.js'
import { ScopedCollaborationCaret } from './scoped-collaboration-caret.js'

interface UseTiptapExtensionsParams {
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  fragment?: Y.XmlFragment | null
  /**
   * Override the default undoRedo behavior. By default, Tiptap's built-in
   * undoRedo is enabled when there is no fragment (standalone editing) and
   * disabled when a fragment is present (collaborative editing uses the
   * shared Y.UndoManager instead).
   */
  undoRedo?: BuildExtensionsOptions['undoRedo']
}

export function useTiptapExtensions({
  nodeClasses,
  singleBlock,
  fragment,
  undoRedo,
}: UseTiptapExtensionsParams): Extensions {
  const provider = useOptionalHocuspocusProvider()

  return useMemo(() => {
    const exts: Extensions = buildExtensions({
      nodeClasses,
      singleBlock,
      undoRedo: undoRedo ?? (fragment ? false : {}),
    })
    if (!fragment) return exts
    exts.push(Collaboration.configure({ fragment }))
    if (provider) {
      exts.push(
        ScopedCollaborationCaret.configure({
          provider,
          user: { name: 'Anonymous', color: SESSION_COLOR },
          render: renderCollabCaret,
          selectionRender: renderCollabSelection,
        }),
      )
    }
    return exts
  }, [nodeClasses, singleBlock, fragment, undoRedo, provider])
}
