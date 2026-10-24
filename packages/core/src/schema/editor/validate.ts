import * as z from 'zod'

import { diagnostics } from '#observability'

import type { ComponentEditorConfig } from './config.js'

import { getSchemaAtPath } from '../schema-at-path.js'
import { unwrapZodSchema } from '../unwrap.js'

export function validateEditorConfig(
  type: string,
  props: z.ZodObject<z.ZodRawShape>,
  editor: ComponentEditorConfig | undefined,
) {
  if (!editor) return

  const seen = new Set<string>()
  for (const action of editor.actions ?? []) {
    if (seen.has(action.id)) {
      throw new Error(
        `Duplicate editor action id "${action.id}" in component "${type}".`,
      )
    }
    seen.add(action.id)
  }

  for (const knob of editor.spacing ?? []) {
    const fieldSchema = getSchemaAtPath(props, knob.field)
    if (
      !fieldSchema ||
      !(unwrapZodSchema(fieldSchema) instanceof z.ZodNumber)
    ) {
      throw new Error(
        `Spacing knob field "${knob.field}" in component "${type}" must resolve to a number field.`,
      )
    }
    const rootKey = knob.field.split('.')[0]!
    if (editor.overrideProps && rootKey in editor.overrideProps) {
      diagnostics.warn(
        { component: type, field: knob.field },
        `Spacing knob field "${knob.field}" in component "${type}" is shadowed by overrideProps; drags will not be visible in the canvas.`,
      )
    }
  }
}
