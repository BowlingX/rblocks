'use client'

import { useEditor } from '@tiptap/react'

import type { SingleBlockConfig } from '#schema'

import { useTiptapExtensions } from '#tiptap/extensions'

interface UseTestEditorParams {
  initialHtml?: string
  singleBlock?: SingleBlockConfig | null
}

/**
 * Story-fixture editor: a minimally-configured Tiptap editor whose
 * `view.dom` carries `role="textbox"` and a stable aria-label so play-mode
 * tests can locate it. Reused across the toolbar/bubble-menu stories.
 */
export function useTestEditor({
  initialHtml = '<p>Lorem ipsum dolor sit amet</p>',
  singleBlock = null,
}: UseTestEditorParams = {}) {
  const extensions = useTiptapExtensions({ singleBlock })
  return useEditor({
    extensions,
    content: initialHtml,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Editor',
        style: 'min-width: 320px; min-height: 80px; outline: none;',
      },
    },
  })
}
