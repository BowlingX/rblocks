import type { ReactNode } from 'react'

import { isRichText } from '#yjs'

import {
  type RichTextRenderFn,
  getRichTextMetaFromSchema,
} from '../richtext.js'
import { ReadonlyTiptapView } from './readonly-tiptap-view.js'

const emptyRichTextStyle = {
  display: 'inline-block',
  minWidth: 1,
  minHeight: '1em',
} as const

export const renderYjsRichText: RichTextRenderFn = (
  value,
  fieldPath,
  fieldSchema,
): ReactNode | undefined => {
  if (!isRichText(value)) return

  const { fragment } = value
  const { nodeClasses, singleBlock } = getRichTextMetaFromSchema(fieldSchema)

  if (fragment.length === 0) {
    return (
      <span
        data-richtext-field={fieldPath}
        data-richtext-empty="true"
        style={emptyRichTextStyle}
      />
    )
  }

  return (
    <ReadonlyTiptapView
      fragment={fragment}
      fieldPath={fieldPath}
      nodeClasses={nodeClasses}
      singleBlock={singleBlock}
    />
  )
}
