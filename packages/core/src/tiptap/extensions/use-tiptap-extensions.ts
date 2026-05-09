'use client'

import { useMemo } from 'react'

import type * as Y from 'yjs'

import { Collaboration } from '@tiptap/extension-collaboration'

import type {
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import { useOptionalHocuspocusProvider } from '#sync'

import {
  renderCollabCaret,
  renderCollabSelection,
  SESSION_COLOR,
} from './collaboration-caret.js'
import {
  type BuildExtensionsOptions,
  buildExtensions,
  resolveEnabledFeatures,
} from './extensions.js'
import { ScopedCollaborationCaret } from './scoped-collaboration-caret.js'

interface UseTiptapExtensionsParams {
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  fragment?: Y.XmlFragment | null
  features?: RichTextFieldMeta['features']
  undoRedo?: BuildExtensionsOptions['undoRedo']
}

export function useTiptapExtensions({
  nodeClasses,
  singleBlock,
  fragment,
  features,
  undoRedo,
}: UseTiptapExtensionsParams) {
  const provider = useOptionalHocuspocusProvider()

  return useMemo(() => {
    const exts = buildExtensions({
      nodeClasses,
      singleBlock,
      features: resolveEnabledFeatures(features),
      undoRedo: undoRedo ?? (fragment ? false : {}),
    })
    if (!fragment) return exts
    exts.push(Collaboration.configure({ fragment }))
    if (provider) {
      exts.push(
        ScopedCollaborationCaret.configure({
          provider,
          // FIXME: Needs to be replaced with the actual user
          user: { name: 'Anonymous', color: SESSION_COLOR },
          render: renderCollabCaret,
          selectionRender: renderCollabSelection,
        }),
      )
    }
    return exts
  }, [nodeClasses, singleBlock, fragment, features, undoRedo, provider])
}
