'use client'

import { useMemo } from 'react'

import type { RichTextActivationChromeProps } from '#cms'

import { useIframeId } from '#frame'
import { richtextMenuKeys, RichtextBubbleMenu } from '#tiptap/bubble-menu'
import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'
import { useAssetDragLabel } from '#tiptap/extensions'
import { RichtextSlashMenu } from '#tiptap/slash'
import { usePortalContainer } from '#ui/theme'

import { useEditorStore } from '../editor-store-context.js'
import { useIframeVirtualReference } from './use-iframe-virtual-reference.js'
import { useMenuPositionSync } from './use-menu-position-sync.js'
import { useRichTextOverlayPosition } from './use-richtext-overlay-position.js'

/** Menus and canvas bindings of the field being edited; mounted only while it is active. */
export function ActiveRichtextChrome({
  editor,
  doc,
  nodeId,
  fieldPath,
  singleBlock,
  features,
  assets,
}: RichTextActivationChromeProps) {
  const iframeId = useIframeId()
  useAssetDragLabel(editor)
  const isCanvasTransforming = useEditorStore((s) => s.isCanvasTransforming)
  const menuKeys = useMemo(
    () => richtextMenuKeys(`${nodeId}-${fieldPath}`),
    [nodeId, fieldPath],
  )
  useMenuPositionSync({ editor, isCanvasTransforming, keys: menuKeys })
  useRichTextOverlayPosition({ editor, iframeId, doc, nodeId })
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
