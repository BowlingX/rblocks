'use client'

import { useMemo } from 'react'

import type {
  RichTextActivationChromeProps,
  RichTextActivationFieldProps,
} from '#cms'

import { useRendererContext } from '#cms/renderer/context.js'
import { useIframeId } from '#frame'
import { richtextMenuKeys, RichtextBubbleMenu } from '#tiptap/bubble-menu'
import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'
import { useAssetDragLabel } from '#tiptap/extensions'
import { RichtextSlashMenu, useSlashPlaceholder } from '#tiptap/slash'
import { usePortalContainer } from '#ui/theme'

import { useEditorStore } from '../editor-store-context.js'
import { useRichTextEditingStore } from './richtext-store-context.js'
import { useActiveEditBlockers } from './use-active-edit-blockers.js'
import { useIframeVirtualReference } from './use-iframe-virtual-reference.js'
import { useMenuPositionSync } from './use-menu-position-sync.js'
import { useRichTextOverlayPosition } from './use-richtext-overlay-position.js'

/** A field on the canvas is active while the rich-text editing store targets it in its frame. */
export function CanvasRichTextField({
  nodeId,
  fieldPath,
  singleBlock,
  assets,
  children,
}: RichTextActivationFieldProps) {
  const iframeId = useIframeId()
  const active = useRichTextEditingStore(
    (s) =>
      s.isEditing &&
      s.iframeId === iframeId &&
      s.nodeId === nodeId &&
      s.fieldPath === fieldPath,
  )
  const slashHint = useSlashPlaceholder({ singleBlock, assets })
  return <>{children({ active, slashHint })}</>
}

/** Menus and canvas bindings of the field being edited; mounted only while it is active. */
export function ActiveRichtextChrome({
  editor,
  nodeId,
  fieldPath,
  singleBlock,
  features,
  assets,
}: RichTextActivationChromeProps) {
  const iframeId = useIframeId()
  const { doc } = useRendererContext()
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
