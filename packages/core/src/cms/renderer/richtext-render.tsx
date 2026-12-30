import type { ReactNode } from 'react'

import type * as z from 'zod'

import { getFieldTitle } from '#schema/unwrap.js'
import { isRichText } from '#yjs'

import { getRichTextMetaFromSchema } from '../richtext.js'
import { RichTextFieldView } from './rich-text-field-view.js'

const emptyRichTextStyle = {
  display: 'inline-block',
  minWidth: 1,
  minHeight: '1em',
} as const

export function renderYjsRichText(
  value: unknown,
  fieldPath: string,
  fieldSchema: z.ZodType | undefined,
  nodeId: string,
): ReactNode | undefined {
  if (!isRichText(value)) return

  const { fragment } = value
  const { nodeClasses, singleBlock, features, assets, tables } =
    getRichTextMetaFromSchema(fieldSchema)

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
    <RichTextFieldView
      fragment={fragment}
      fieldPath={fieldPath}
      nodeId={nodeId}
      nodeClasses={nodeClasses}
      singleBlock={singleBlock}
      features={features}
      assets={assets}
      tables={tables}
      label={fieldSchema && getFieldTitle(fieldSchema)}
    />
  )
}
