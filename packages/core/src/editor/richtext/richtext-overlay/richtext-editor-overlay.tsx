'use client'

import { memo } from 'react'

import { usePortalContainer } from '#ui/theme'

import { useRichTextEditingStore } from '../richtext-store-context.js'
import { Mask } from './mask.js'
import styles from './richtext-overlay.module.css'
import {
  useDismissListeners,
  useStopEditingWhenFragmentGone,
} from './use-editing-guards.js'

export const RichTextEditorOverlay = memo(function RichTextEditorOverlay() {
  const isEditing = useRichTextEditingStore((s) => s.isEditing)
  const stopEditing = useRichTextEditingStore((s) => s.stopEditing)
  const setControlsLayer = useRichTextEditingStore((s) => s.setControlsLayer)
  const portalContainer = usePortalContainer()

  useStopEditingWhenFragmentGone()
  useDismissListeners(isEditing, stopEditing, portalContainer)

  if (!isEditing) return null
  return (
    <>
      <Mask />
      <div ref={setControlsLayer} className={styles['controls']} />
    </>
  )
})
