'use client'

import { memo, useMemo } from 'react'

import type * as Y from 'yjs'

import { EditorContent, useEditor } from '@tiptap/react'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import { useEditorStore } from '#editor/editor-store-context.jsx'
import { useIframeId } from '#editor/iframe/iframe-id-context.js'
import { useRichTextEditingStore } from '#editor/richtext/richtext-store-context.jsx'
import { richtextMenuKeys, RichtextBubbleMenu } from '#tiptap/bubble-menu'
import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'
import editorResetStyles from '#tiptap/editor-reset.module.css'
import { RemoteCaretFlags, useTiptapExtensions } from '#tiptap/extensions'
import { RichtextSlashMenu, useSlashPlaceholder } from '#tiptap/slash'
import { usePortalContainer } from '#ui/theme'

import { isInsideSymbol, useRendererContext } from './context.js'
import { useActiveEditBlockers } from './use-active-edit-blockers.js'
import { useEditingActivation } from './use-editing-activation.js'
import { useIframeVirtualReference } from './use-iframe-virtual-reference.js'
import { useMenuPositionSync } from './use-menu-position-sync.js'
import { useRichTextOverlayPosition } from './use-richtext-overlay-position.js'

interface ReadonlyTiptapViewProps {
  fragment: Y.XmlFragment
  fieldPath: string
  nodeId: string
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
}

const wrapperStyleInactive = { display: 'contents' } as const
const wrapperStyleActive = {
  display: 'contents',
  pointerEvents: 'auto',
} as const
const editorAttributes = {
  class: editorResetStyles['editor']!,
  style: 'outline: none;',
}

export const ReadonlyTiptapView = memo(function ReadonlyTiptapView({
  fragment,
  fieldPath,
  nodeId,
  nodeClasses,
  singleBlock,
  features,
  assets,
}: ReadonlyTiptapViewProps) {
  const slashHint = useSlashPlaceholder({ singleBlock, assets })
  const { doc, symbolPath } = useRendererContext()
  const editable = !isInsideSymbol(symbolPath)
  const iframeId = useIframeId()
  const isActiveForField = useRichTextEditingStore(
    (s) =>
      s.isEditing &&
      s.iframeId === iframeId &&
      s.nodeId === nodeId &&
      s.fieldPath === fieldPath,
  )
  const isActive = editable && isActiveForField
  const extensions = useTiptapExtensions({
    nodeClasses,
    singleBlock,
    fragment,
    features,
    assets,
    slashHint,
    interaction: isActive ? 'editing' : 'readonly',
  })
  const portalContainer = usePortalContainer()

  const editor = useEditor(
    {
      extensions,
      editable: isActive,
      immediatelyRender: true,
      injectCSS: false,
      enableInputRules: isActive,
      enablePasteRules: isActive,
      editorProps: { attributes: editorAttributes },
    },
    [extensions],
  )

  const isCanvasTransforming = useEditorStore(
    (s) => isActive && s.isCanvasTransforming,
  )

  useEditingActivation(editor, isActive)
  useActiveEditBlockers(editor, isActive)

  const menuKeys = useMemo(
    () => richtextMenuKeys(`${nodeId}-${fieldPath}`),
    [nodeId, fieldPath],
  )

  useMenuPositionSync({
    editor,
    isActive,
    isCanvasTransforming,
    keys: menuKeys,
  })

  useRichTextOverlayPosition({ editor, isActive, iframeId, doc, nodeId })

  const { getReferencedVirtualElement, getReferenceScale } =
    useIframeVirtualReference(editor)

  return (
    <>
      <EditorContent
        data-richtext-field={editable ? fieldPath : undefined}
        editor={editor}
        style={isActive ? wrapperStyleActive : wrapperStyleInactive}
      />
      <RemoteCaretFlags editor={editor} />
      {isActive && (
        <>
          <RichtextBubbleMenu
            editor={editor}
            singleBlock={singleBlock}
            features={features}
            assets={assets}
            appendTo={portalContainer}
            getReferencedVirtualElement={getReferencedVirtualElement}
            pluginKey={menuKeys.bubble}
            className={
              isCanvasTransforming ? bubbleStyles['hidden'] : undefined
            }
          />
          <RichtextSlashMenu
            editor={editor}
            singleBlock={singleBlock}
            assets={assets}
            appendTo={portalContainer}
            getReferencedVirtualElement={getReferencedVirtualElement}
            pluginKey={menuKeys.slash}
            hidden={isCanvasTransforming}
            getReferenceScale={getReferenceScale}
          />
        </>
      )}
    </>
  )
})
