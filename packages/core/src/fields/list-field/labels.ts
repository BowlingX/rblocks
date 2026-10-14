import type * as z from 'zod'

import {
  type FieldLabelSource,
  withFieldMessages,
} from '#schema/field-messages.js'

import { DEFAULT_LABELS, messages } from './list-field.lang.js'

export type LabelKey = keyof typeof messages

/** A generated control's English label and where a form takes the label it shows from. */
export interface ControlLabel {
  label: string
  source: FieldLabelSource
}

export const coreLabel = (key: LabelKey) => ({
  label: DEFAULT_LABELS[key],
  source: messages[key],
})

/** Builds a control with its English label and records where forms take its labels from. */
export function labelled<T extends z.ZodType>(
  { label, source }: ControlLabel,
  build: (meta: { label: string }) => T,
  options?: Readonly<Record<string, FieldLabelSource>>,
) {
  return withFieldMessages(build({ label }), {
    label: source,
    ...(options && { options }),
  })
}

export function countProblem(
  problems: string[],
  name: string,
  value: number,
  max: number,
) {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    problems.push(`${name} must be a whole number from 1 to ${max}.`)
  }
}
