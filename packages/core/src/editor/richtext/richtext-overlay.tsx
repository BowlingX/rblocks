'use client'

import { memo, useEffect, useMemo } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { usePortalContainer } from '#ui/theme'

import { useDocumentNavigation } from '../document-navigation.js'
import styles from './richtext-overlay.module.css'
import { useRichTextEditingStore } from './richtext-store.js'

/**
 * Stops inline editing when the edited fragment is gone
 */
function useStopEditingWhenFragmentGone() {
  const navigation = useDocumentNavigation()
  const doc = navigation?.currentDoc ?? null
  const { isEditing, nodeId, fieldPath, fragment, stopEditing } =
    useRichTextEditingStore(
      useShallow((s) => ({
        isEditing: s.isEditing,
        nodeId: s.nodeId,
        fieldPath: s.fieldPath,
        fragment: s.fragment,
        stopEditing: s.stopEditing,
      })),
    )

  useEffect(() => {
    if (!isEditing || !doc || !nodeId || !fieldPath || !fragment) return
    const { ydoc } = doc
    const check = () => {
      if (doc.getRichTextFragment(nodeId, fieldPath) !== fragment) {
        stopEditing()
      }
    }
    ydoc.on('afterTransaction', check)
    return () => ydoc.off('afterTransaction', check)
  }, [isEditing, doc, nodeId, fieldPath, fragment, stopEditing])
}

export const RichTextEditorOverlay = memo(function RichTextEditorOverlay() {
  const isEditing = useRichTextEditingStore((s) => s.isEditing)
  const stopEditing = useRichTextEditingStore((s) => s.stopEditing)
  const portalContainer = usePortalContainer()

  useStopEditingWhenFragmentGone()

  useEffect(() => {
    if (!isEditing) return
    const controller = new AbortController()
    document.addEventListener(
      'click',
      (e) => {
        const target = e.target
        if (
          target instanceof Node &&
          portalContainer &&
          portalContainer.contains(target)
        ) {
          return
        }
        stopEditing()
      },
      { signal: controller.signal },
    )
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          stopEditing()
        }
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [isEditing, stopEditing, portalContainer])

  if (!isEditing) return null
  return <Mask />
})

const Mask = memo(function Mask() {
  const { canvasPosition, dimensions } = useRichTextEditingStore(
    useShallow((s) => ({
      canvasPosition: s.canvasPosition,
      dimensions: s.dimensions,
    })),
  )
  if (!canvasPosition || !dimensions) return null
  return (
    <MaskRects
      top={canvasPosition.y}
      left={canvasPosition.x}
      width={dimensions.width}
      height={dimensions.height}
    />
  )
})

interface MaskRectsProps {
  top: number
  left: number
  width: number
  height: number
}

const MaskRects = memo(function MaskRects({
  top,
  left,
  width,
  height,
}: MaskRectsProps) {
  const right = left + width
  const bottom = top + height

  const gutterStyles = useMemo(
    () => [
      { top: 0, left: 0, right: 0, height: top },
      { top: bottom, left: 0, right: 0, bottom: 0 },
      { top, left: 0, width: left, height },
      { top, left: right, right: 0, height },
    ],
    [top, bottom, left, right, height],
  )
  const outlineStyle = useMemo(
    () => ({ top, left, width, height }),
    [top, left, width, height],
  )

  return (
    <>
      {gutterStyles.map((style, i) => (
        <div
          // oxlint-disable-next-line eslint-plugin-react/no-array-index-key
          key={i}
          className={styles['gutter']}
          style={style}
          role="presentation"
        />
      ))}
      <div
        className={styles['outline']}
        style={outlineStyle}
        aria-hidden="true"
      />
    </>
  )
})
