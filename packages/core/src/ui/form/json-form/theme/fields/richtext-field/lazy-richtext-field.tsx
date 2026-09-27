'use client'

import { Suspense, lazy, useState } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'

import { FieldLabel } from '#ui/form/field'
import { fieldSurface } from '#ui/form/field-surface.js'

import {
  loadRichTextField,
  loadedRichTextField,
} from './load-richtext-field.js'
import styles from './richtext-field.module.css'

const RichTextFieldContent = lazy(() =>
  loadRichTextField().then((module) => ({ default: module.RichTextField })),
)

function RichTextFieldPending<T, S extends RJSFSchema>({
  schema,
  uiSchema,
}: FieldProps<T, S>) {
  const title = schema.title ?? uiSchema?.['ui:title']
  return (
    <div className={styles['fieldWrapper']} data-field-type="richtext">
      {title ? <FieldLabel>{title}</FieldLabel> : null}
      <div className={fieldSurface({ class: styles['container'] })}>
        <div className={styles['editor']}>{' '}</div>
      </div>
    </div>
  )
}

/** Keeps the editor stack out of forms without richtext until one renders; once loaded it renders directly. */
export function RichTextField<T = unknown, S extends RJSFSchema = RJSFSchema>(
  props: FieldProps<T, S>,
) {
  const [Loaded] = useState(loadedRichTextField)
  if (Loaded) return <Loaded {...props} />
  return (
    <Suspense fallback={<RichTextFieldPending {...props} />}>
      <RichTextFieldContent {...(props as FieldProps)} />
    </Suspense>
  )
}
