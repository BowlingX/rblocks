'use client'

import { useCallback } from 'react'

import { type Editor, EditorContent } from '@tiptap/react'

interface EditorPlaceProps {
  editor: Editor | null
  /** Whether the editor is here now */
  isHere: boolean
  /** Shown while it is elsewhere */
  picture: Node | null
  className?: string
}

/** One of the places an editor moves between. */
export function EditorPlace({
  editor,
  isHere,
  picture,
  className,
}: EditorPlaceProps) {
  const showPicture = useCallback(
    (element: HTMLElement | null) => {
      if (element && picture) element.replaceChildren(picture)
    },
    [picture],
  )
  return isHere ? (
    <EditorContent editor={editor} className={className} />
  ) : (
    <div ref={showPicture} className={className} inert aria-hidden="true" />
  )
}
