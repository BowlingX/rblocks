'use client'

import { useMemo } from 'react'

import type { RichTextActivationChromeProps } from '#cms'

import { useIframeId } from '#frame'
import {
  richtextMenuKeys,
  RichtextBubbleMenu,
  useMenusFollowScroll,
} from '#tiptap/bubble-menu'
import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'
import { useAssetDragLabel } from '#tiptap/extensions'
import { RichtextSlashMenu } from '#tiptap/slash'
import { usePortalContainer } from '#ui/theme'

import { useEditorStore } from '../editor-store-context.js'
import { CanvasContentControls } from './canvas-content-controls.js'
import { useFrameProjection } from './use-frame-projection.js'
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
  tables,
}: RichTextActivationChromeProps) {
  const iframeId = useIframeId()
  useAssetDragLabel(editor)
  const isCanvasTransforming = useEditorStore((s) => s.isCanvasTransforming)
  const menuKeys = useMemo(
    () => richtextMenuKeys(`${nodeId}-${fieldPath}`),
    [nodeId, fieldPath],
  )
  useMenusFollowScroll(editor, menuKeys)
  useMenuPositionSync({ editor, isCanvasTransforming, keys: menuKeys })
  useRichTextOverlayPosition({ editor, iframeId, doc, nodeId })
  const { projectRect, getReferenceScale } = useFrameProjection(editor)
  const portalContainer = usePortalContainer()
  return (
    <>
      <RichtextBubbleMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        tables={tables}
        appendTo={portalContainer}
        projectRect={projectRect}
        pluginKey={menuKeys.bubble}
        className={isCanvasTransforming ? bubbleStyles['hidden'] : undefined}
      />
      <RichtextSlashMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        tables={tables}
        appendTo={portalContainer}
        projectRect={projectRect}
        pluginKey={menuKeys.slash}
        hidden={isCanvasTransforming}
        getReferenceScale={getReferenceScale}
      />
      <CanvasContentControls
        editor={editor}
        showsInsert
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        tables={tables}
      />
    </>
  )
}
