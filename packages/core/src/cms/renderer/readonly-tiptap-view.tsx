'use client'

import { memo, useMemo } from 'react'

import type * as Y from 'yjs'

import { type Editor, EditorContent } from '@tiptap/react'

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
import {
  RemoteCaretFlags,
  useAssetDragLabel,
  useTiptapExtensions,
} from '#tiptap/extensions'
import { RichtextSlashMenu, useSlashPlaceholder } from '#tiptap/slash'
import { usePortalContainer } from '#ui/theme'

import { isInsideSymbol, useRendererContext } from './context.js'
import { useActivatedEditor } from './use-activated-editor.js'
import { useActiveEditBlockers } from './use-active-edit-blockers.js'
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
const editorProps = {
  attributes: {
    class: editorResetStyles['editor']!,
    style: 'outline: none;',
  },
}

function useFieldActivation(nodeId: string, fieldPath: string) {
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
  return { doc, editable, iframeId, isActive: editable && isActiveForField }
}

interface ActiveRichtextChromeProps extends Pick<
  ReadonlyTiptapViewProps,
  'nodeId' | 'fieldPath' | 'singleBlock' | 'features' | 'assets'
> {
  editor: Editor
  iframeId: string | null
  doc: ReturnType<typeof useRendererContext>['doc']
}

/** Menus and canvas bindings of the field being edited; mounted only while it is active. */
function ActiveRichtextChrome({
  editor,
  iframeId,
  doc,
  nodeId,
  fieldPath,
  singleBlock,
  features,
  assets,
}: ActiveRichtextChromeProps) {
  useAssetDragLabel(editor)
  useActiveEditBlockers(editor, true)
  const isCanvasTransforming = useEditorStore((s) => s.isCanvasTransforming)
  const menuKeys = useMemo(
    () => richtextMenuKeys(`${nodeId}-${fieldPath}`),
    [nodeId, fieldPath],
  )
  useMenuPositionSync({
    editor,
    isActive: true,
    isCanvasTransforming,
    keys: menuKeys,
  })
  useRichTextOverlayPosition({ editor, isActive: true, iframeId, doc, nodeId })
  const { getReferencedVirtualElement, getReferenceScale } =
    useIframeVirtualReference(editor)
  const portalContainer = usePortalContainer()
  return (
    <>
      <RichtextBubbleMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        appendTo={portalContainer}
        getReferencedVirtualElement={getReferencedVirtualElement}
        pluginKey={menuKeys.bubble}
        className={isCanvasTransforming ? bubbleStyles['hidden'] : undefined}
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
  )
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
  const { doc, editable, iframeId, isActive } = useFieldActivation(
    nodeId,
    fieldPath,
  )
  const extensions = useTiptapExtensions({
    nodeClasses,
    singleBlock,
    fragment,
    features,
    assets,
    slashHint,
  })
  const editor = useActivatedEditor(extensions, editorProps, isActive)

  return (
    <>
      <EditorContent
        data-richtext-field={editable ? fieldPath : undefined}
        editor={editor}
        style={isActive ? wrapperStyleActive : wrapperStyleInactive}
      />
      <RemoteCaretFlags editor={editor} />
      {isActive && editor && (
        <ActiveRichtextChrome
          editor={editor}
          iframeId={iframeId}
          doc={doc}
          nodeId={nodeId}
          fieldPath={fieldPath}
          singleBlock={singleBlock}
          features={features}
          assets={assets}
        />
      )}
    </>
  )
})
