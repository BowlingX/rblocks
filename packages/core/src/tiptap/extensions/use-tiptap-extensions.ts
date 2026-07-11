'use client'

import { useMemo } from 'react'

import type * as Y from 'yjs'

import { Collaboration } from '@tiptap/extension-collaboration'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { cx } from 'cva'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { useOptionalHocuspocusProvider } from '#sync'

import { AssetLinkMark } from './asset-link-mark.js'
import { AssetNodeView } from './asset-node-view.js'
import { AssetNode } from './asset-node.js'
import assetStyles from './asset-node.module.css'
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
import { createPlaceholderExtension } from './placeholder.js'
import { ScopedCollaborationCaret } from './scoped-collaboration-caret.js'

const AssetNodeWithView = AssetNode.extend({
  addNodeView() {
    return ReactNodeViewRenderer(AssetNodeView)
  },
})

function configureAssetNode(
  assets: RichTextAssetsMeta | null | undefined,
  nodeClasses: RichTextNodeClasses | null | undefined,
) {
  return AssetNodeWithView.configure({
    assets: assets ?? null,
    ...(nodeClasses?.asset
      ? { HTMLAttributes: { class: nodeClasses.asset } }
      : {}),
  })
}

function configureAssetLinkMark(
  proxyBase: string | undefined,
  nodeClasses: RichTextNodeClasses | null | undefined,
) {
  return AssetLinkMark.configure({
    proxyBase,
    HTMLAttributes: {
      class: cx(assetStyles['assetLink'], nodeClasses?.assetLink),
    },
  })
}

interface UseTiptapExtensionsParams {
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  fragment?: Y.XmlFragment | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  undoRedo?: BuildExtensionsOptions['undoRedo']
  slashHint?: string | null
  placeholder?: string | null
}

export function useTiptapExtensions({
  nodeClasses,
  singleBlock,
  fragment,
  features,
  assets,
  undoRedo,
  slashHint,
  placeholder,
}: UseTiptapExtensionsParams) {
  const provider = useOptionalHocuspocusProvider()
  const proxyBase = useAssetProxyBase()

  return useMemo(() => {
    const exts = buildExtensions({
      nodeClasses,
      singleBlock,
      features: resolveEnabledFeatures(features),
      assetNode: configureAssetNode(assets, nodeClasses),
      assetLinkMark: configureAssetLinkMark(proxyBase, nodeClasses),
      undoRedo: undoRedo ?? (fragment ? false : {}),
    })
    if (slashHint || placeholder) {
      exts.push(createPlaceholderExtension({ slashHint, placeholder }))
    }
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
  }, [
    nodeClasses,
    singleBlock,
    fragment,
    features,
    assets,
    undoRedo,
    slashHint,
    placeholder,
    provider,
    proxyBase,
  ])
}
