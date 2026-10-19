import type { FieldConstraints } from '#registry/field-constraints.js'
import type { RichTextSchemaConstraint } from '#registry/richtext-constraints.js'

import type { FieldResolutions } from './field-resolutions.js'

import { lookupProblems } from './lookup-check.js'
import { referenceProblems } from './reference-check.js'
import { propsFrom } from './reference-targets.js'
import { applyAssetResolutions } from './resolve-assets.js'
import { applyLinkResolutions } from './resolve-links.js'
import { richTextProblems } from './richtext-check.js'
import {
  branchTargets,
  inWrittenBranch,
  writeBelowField,
} from './value-paths.js'

/** Resolves before validating: the schema describes the resolved marker, not what a caller writes. */
export function resolvedRichTextProblems(
  resolve: readonly unknown[],
  validate: unknown,
  constraint: RichTextSchemaConstraint,
  ctx: Pick<FieldResolutions, 'assets' | 'links'>,
): string[] {
  const links = resolve.flatMap((part) => applyLinkResolutions(part, ctx.links))
  if (links.length > 0) return links

  const assets = resolve.flatMap((part) =>
    applyAssetResolutions(part, constraint, ctx.assets),
  )
  if (assets.length > 0) return assets

  return richTextProblems(validate, constraint)
}

function insideRichTextMessages(
  richText: readonly RichTextSchemaConstraint[],
  props: Record<string, unknown>,
  path: string,
) {
  return richText.flatMap((constraint) => {
    const below = writeBelowField(constraint.path, path)
    if (
      !below ||
      !inWrittenBranch(props, { constraint, path: below.fieldPath })
    ) {
      return []
    }
    return [
      `"${path}" writes inside the rich-text field "${below.fieldPath}". Write the whole document there or use edit_richtext.`,
    ]
  })
}

function richTextBagProblems(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'richText'> | undefined,
  ctx: Pick<FieldResolutions, 'assets' | 'links'>,
  props: Record<string, unknown>,
) {
  const richText = descriptor?.richText ?? []
  const messages: string[] = []
  const refused: string[] = []
  for (const [path, value] of Object.entries(bag)) {
    messages.push(...insideRichTextMessages(richText, props, path))
    for (const target of branchTargets(richText, path, value, props)) {
      const found = resolvedRichTextProblems(
        [target.value],
        target.value,
        target.constraint,
        ctx,
      )
      for (const message of found) messages.push(`"${target.path}": ${message}`)
      if (found.length > 0) refused.push(target.path)
    }
  }
  return { messages, refused }
}

/**
 * References first: they rewrite each value from the resolved row, so everything after validates
 * what will be stored. An unresolved id leaves the raw input in place, so nothing else is checked.
 */
export function resolvedBagProblems(
  bag: Record<string, unknown>,
  descriptor: FieldConstraints | undefined,
  ctx: FieldResolutions,
  props = propsFrom(bag),
) {
  const references = referenceProblems(bag, descriptor, ctx, props)
  if (references.unresolved) return { ...references, refused: [] }
  const richText = richTextBagProblems(bag, descriptor, ctx, props)
  return {
    unresolved: false,
    messages: [
      ...references.messages,
      ...lookupProblems(bag, descriptor, ctx.lookups, props),
      ...richText.messages,
    ],
    /** Rich-text paths refused here; their schema issues would only repeat it. */
    refused: richText.refused,
  }
}
