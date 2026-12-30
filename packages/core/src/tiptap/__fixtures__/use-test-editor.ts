'use client'

import { useEditor } from '@tiptap/react'
import { cx } from 'cva'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import contentStyles from '#tiptap/editor-content.module.css'
import resetStyles from '#tiptap/editor-reset.module.css'
import { useTiptapExtensions } from '#tiptap/extensions'
import tableStyles from '#tiptap/table/tables.module.css'

interface UseTestEditorParams {
  initialHtml?: string
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  tables?: RichTextTablesMeta | null
  slashHint?: string | null

  placeholder?: string | null
}

/**
 * Story-fixture editor: a minimally-configured Tiptap editor whose
 * `view.dom` carries `role="textbox"` and a stable aria-label so play-mode
 * tests can locate it. Reused across the toolbar/bubble-menu stories.
 */
export function useTestEditor({
  initialHtml = '<p>Lorem ipsum dolor sit amet</p>',
  singleBlock = null,
  features,
  assets = null,
  tables = null,
  slashHint = null,
  placeholder = null,
}: UseTestEditorParams = {}) {
  const extensions = useTiptapExtensions({
    singleBlock,
    features,
    assets,
    tables,
    slashHint,
    placeholder,
  })
  return useEditor({
    extensions,
    content: initialHtml,
    immediatelyRender: true,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Editor',
        class: cx(
          resetStyles['editor'],
          contentStyles['content'],
          tableStyles['tables'],
        ),
        style:
          'min-width: 320px; min-height: 80px; outline: none; color: var(--blocks-foreground);',
      },
    },
  })
}
