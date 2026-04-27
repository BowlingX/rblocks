import type { ReactNode } from 'react'

import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror'

import { isRichText } from '#yjs'

import {
  type RichTextRenderFn,
  getRichTextMetaFromSchema,
  pmSchema,
  renderRichTextJsonToReact,
} from '../richtext.js'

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

  const json = yXmlFragmentToProseMirrorRootNode(fragment, pmSchema).toJSON()
  return renderRichTextJsonToReact(json, fieldPath, nodeClasses, singleBlock)
}
