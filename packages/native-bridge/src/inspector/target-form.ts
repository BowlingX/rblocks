import { symbolRefOf } from '@rblocks/core/internal/editor/symbol-ref.js'
import { zodIssuesOf } from '@rblocks/core/schema'

import type {
  FormIssue,
  FormTarget,
  InspectorForm,
  JsonObject,
} from '#protocol'

import { BridgeError } from '#transport'

import { describeSchemaForm, type FormLanguage } from './component-form.js'
import {
  type FormDocument,
  formSchemaOf,
  type FormValues,
  formValuesOf,
  targetKey,
} from './form-source.js'
import { previewedFormSnapshot } from './richtext-preview.js'
import { asJson } from './ui-schema-json.js'

/** The issues of a form's values against its schema, refinements included. */
export function validateForm(
  document: FormDocument,
  target: FormTarget,
  value: JsonObject,
): FormIssue[] {
  const form = formSchemaOf(document, target)
  if (!form) {
    throw new BridgeError({
      code: 'not_found',
      message: `${targetKey(target)} has no form`,
    })
  }
  return zodIssuesOf(form.schema, value)
}

/** Reads a form's values as JSON, each richtext field as a placeholder with the start of its text, again only once they changed. */
export function formValueReader({ read }: FormValues) {
  let snapshot: Record<string, unknown> | undefined
  let value: JsonObject = {}
  return () => {
    const next = previewedFormSnapshot(read())
    if (next !== snapshot) {
      snapshot = next
      value = asJson<JsonObject>(next ?? {})
    }
    return value
  }
}

/** A form's values as {@link formValueReader} reads them. */
export function formValue(document: FormDocument, target: FormTarget) {
  return formValueReader(formValuesOf(document, target))()
}

/** The symbol a target shows, by its document; null for a component and the document itself. */
export function describeSymbol({ doc }: FormDocument, target: FormTarget) {
  if (target.kind !== 'node') return null
  const { symbolId, name } = symbolRefOf(doc, target.nodeId)
  return symbolId === null ? null : { symbolId, name }
}

/** The form of a target in a language, its schemas described once per schema and language; null for one without a form. */
export async function describeForm(
  document: FormDocument,
  target: FormTarget,
  language: FormLanguage,
): Promise<InspectorForm | null> {
  const form = formSchemaOf(document, target)
  if (!form) return null
  const { type, title, schema } = form
  return {
    type,
    title,
    ...(await describeSchemaForm(schema, language)),
    value: formValue(document, target),
  }
}
