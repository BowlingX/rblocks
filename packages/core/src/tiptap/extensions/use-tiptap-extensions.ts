'use client'

import { useMemo } from 'react'

import type * as Y from 'yjs'

import { ReactNodeViewRenderer } from '@tiptap/react'
import { cx } from 'cva'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { useOptionalHocuspocusProvider } from '#sync'

import type { DocumentHrefResolver } from './link-mark-schema.js'

import { ASSET_NODE_NAME } from './asset-attrs.js'
import { AssetNodeView } from './asset-node-view.js'
import { AssetNode } from './asset-node.js'
import assetStyles from './asset-node.module.css'
import {
  renderCollabCaret,
  renderCollabSelection,
} from './collaboration-caret.js'
import { CollaborationSync } from './collaboration-sync.js'
import {
  type BuildExtensionsOptions,
  buildExtensions,
  resolveEnabledFeatures,
} from './extensions.js'
import extensionStyles from './extensions.module.css'
import { LinkMark } from './link-mark.js'
import { createPlaceholderExtension } from './placeholder.js'
import {
  type FragmentMapping,
  PrebuiltFragmentDoc,
} from './prebuilt-fragment-doc.js'
import { ScopedCollaborationCaret } from './scoped-collaboration-caret.js'
import { focusSelectedCaption } from './use-asset-caption-edit.js'

const AssetNodeWithView = AssetNode.extend({
  addNodeView() {
    // A text selection across the node selects it too, so it shows its outline and caption.
    return ReactNodeViewRenderer(AssetNodeView, {
      selectedOnTextSelection: true,
    })
  },
  addKeyboardShortcuts() {
    const focusCaption = () => focusSelectedCaption(this.editor)
    return { Enter: focusCaption, ArrowDown: focusCaption }
  },
})

function hasAssetNode(fragment: Y.XmlFragment | null | undefined) {
  if (!fragment) return false
  const walker = fragment.createTreeWalker(
    (node) => (node as Y.XmlElement).nodeName === ASSET_NODE_NAME,
  )
  return !walker.next().done
}

/**
 * An editor with no node views skips the doc-view rebuild `EditorContent` does
 * on mount, so only fields that can hold an asset get the React view. The
 * fragment is scanned too, for content authored before `assets` was removed.
 */
function configureAssetNode(
  assets: RichTextAssetsMeta | null | undefined,
  nodeClasses: RichTextNodeClasses | null | undefined,
  fragment: Y.XmlFragment | null | undefined,
) {
  const node = assets || hasAssetNode(fragment) ? AssetNodeWithView : AssetNode
  return node.configure({
    assets: assets ?? null,
    nodeClasses: nodeClasses ?? null,
    ...(nodeClasses?.asset
      ? { HTMLAttributes: { class: nodeClasses.asset } }
      : {}),
  })
}

function configureLinkMark(
  proxyBase: string | undefined,
  resolveDocumentHref: DocumentHrefResolver | undefined,
  nodeClasses: RichTextNodeClasses | null | undefined,
) {
  return LinkMark.configure({
    proxyBase,
    resolveDocumentHref,
    HTMLAttributes: {
      class: cx(assetStyles['link'], nodeClasses?.link),
    },
  })
}

interface UseTiptapExtensionsParams {
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  fragment?: Y.XmlFragment | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  tables?: RichTextTablesMeta | null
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
  tables,
  undoRedo,
  slashHint,
  placeholder,
}: UseTiptapExtensionsParams) {
  const provider = useOptionalHocuspocusProvider()
  const proxyBase = useAssetProxyBase()
  const resolveDocumentHref = useOptionalWorkspaceConfig()?.resolveDocumentHref

  const takesTables = !!tables

  return useMemo(() => {
    const exts = buildExtensions({
      nodeClasses,
      singleBlock,
      features: resolveEnabledFeatures(features),
      tables: takesTables,
      assetNode: configureAssetNode(assets, nodeClasses, fragment),
      linkMark: configureLinkMark(proxyBase, resolveDocumentHref, nodeClasses),
      undoRedo: undoRedo ?? (fragment ? false : {}),
      dropCursorClass: extensionStyles['dropCursor'],
    })
    if (slashHint || placeholder) {
      exts.push(createPlaceholderExtension({ slashHint, placeholder }))
    }
    if (!fragment) return exts
    const mapping: FragmentMapping = new Map()
    exts.push(
      PrebuiltFragmentDoc.configure({ fragment, mapping }),
      CollaborationSync.configure({ fragment, ySyncOptions: { mapping } }),
    )
    if (provider) {
      exts.push(
        ScopedCollaborationCaret.configure({
          provider,
          fragment,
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
    takesTables,
    undoRedo,
    slashHint,
    placeholder,
    provider,
    proxyBase,
    resolveDocumentHref,
  ])
}
