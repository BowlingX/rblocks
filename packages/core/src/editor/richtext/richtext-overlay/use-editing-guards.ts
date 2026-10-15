'use client'

import { useEffect } from 'react'

import { useShallow } from 'zustand/react/shallow'

import { useDocumentNavigation } from '#editor/document-navigation.jsx'

import { useRichTextEditingStore } from '../richtext-store-context.js'

function insidePortal(e: Event, portalContainer: HTMLElement | null) {
  // composedPath() keeps the dispatch-time ancestors even when the
  // click target was detached mid-dispatch (e.g. the slash menu closes
  // itself while handling the click).
  return !!portalContainer && e.composedPath().includes(portalContainer)
}

type EditingDoc = NonNullable<
  ReturnType<typeof useDocumentNavigation>
>['currentDoc']

function watchFragmentGone(
  doc: NonNullable<EditingDoc>,
  nodeId: string | null,
  fieldPath: string | null,
  fragment: unknown,
  stopEditing: () => void,
) {
  if (!nodeId || !fieldPath || !fragment) return
  const { ydoc } = doc
  const check = () => {
    if (doc.getRichTextFragment(nodeId, fieldPath) !== fragment) {
      stopEditing()
    }
  }
  ydoc.on('afterTransaction', check)
  check()
  return () => ydoc.off('afterTransaction', check)
}

/**
 * Stops inline editing when the edited fragment is gone
 */
export function useStopEditingWhenFragmentGone() {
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
    if (!isEditing || !doc) return
    return watchFragmentGone(doc, nodeId, fieldPath, fragment, stopEditing)
  }, [isEditing, doc, nodeId, fieldPath, fragment, stopEditing])
}

export function useDismissListeners(
  isEditing: boolean,
  stopEditing: () => void,
  portalContainer: HTMLElement | null,
) {
  useEffect(() => {
    if (!isEditing) return
    const controller = new AbortController()
    const onClick = (e: MouseEvent) => {
      if (insidePortal(e, portalContainer)) return
      stopEditing()
    }
    const onKeydown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      stopEditing()
    }
    document.addEventListener('click', onClick, { signal: controller.signal })
    document.addEventListener('keydown', onKeydown, {
      signal: controller.signal,
    })
    return () => controller.abort()
  }, [isEditing, stopEditing, portalContainer])
}
