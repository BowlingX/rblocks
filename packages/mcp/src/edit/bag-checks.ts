import type { FieldConstraints } from '#registry/field-constraints.js'
import type { RichTextSchemaConstraint } from '#registry/richtext-constraints.js'

import type { RuntimeCheckContext } from './check-context.js'

import { lookupProblems } from './lookup-check.js'
import { referenceProblems } from './reference-check.js'
import { inWrittenBranch, propsFrom } from './reference-targets.js'
import { applyAssetResolutions } from './resolve-assets.js'
import { applyLinkResolutions } from './resolve-links.js'
import { richTextProblems } from './richtext-check.js'
import { richTextTargets } from './richtext-targets.js'
import { writeBelowField } from './value-paths.js'

/** Resolves before validating: the schema describes the resolved marker, not what a caller writes. */
export function resolvedRichTextProblems(
  resolve: readonly unknown[],
  validate: unknown,
  constraint: RichTextSchemaConstraint,
  ctx: Pick<RuntimeCheckContext, 'assets' | 'links'>,
): string[] {
  const links = resolve.flatMap((part) => applyLinkResolutions(part, ctx.links))
  if (links.length > 0) return links

  const assets = resolve.flatMap((part) =>
    applyAssetResolutions(part, constraint, ctx.assets),
  )
  if (assets.length > 0) return assets

  return richTextProblems(validate, constraint)
}

function richTextBagProblems(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'richText'> | undefined,
  ctx: RuntimeCheckContext,
  props: Record<string, unknown>,
): string[] {
  const messages: string[] = []
  const richText = (descriptor?.richText ?? []).filter((constraint) =>
    inWrittenBranch(props, constraint),
  )

  for (const [path, value] of Object.entries(bag)) {
    for (const constraint of richText) {
      const below = writeBelowField(constraint.path, path)
      if (below) {
        messages.push(
          `"${path}" writes inside the rich-text field "${below.fieldPath}". Write the whole document there or use edit_richtext.`,
        )
      }
    }
    for (const target of richTextTargets({ richText }, path, value)) {
      const found = resolvedRichTextProblems(
        [target.value],
        target.value,
        target.constraint,
        ctx,
      )
      for (const message of found) {
        messages.push(`"${target.path}": ${message}`)
      }
    }
  }
  return messages
}

/** Only a field in a union branch needs the node's current props to know which branch a write lands in. */
function hasUnionScope(descriptor: FieldConstraints | undefined) {
  return [
    ...(descriptor?.references ?? []),
    ...(descriptor?.lookups ?? []),
    ...(descriptor?.richText ?? []),
  ].some((constraint) => constraint.scope)
}

/**
 * References first: they rewrite each value from the resolved row, so everything after validates
 * what will be stored. An unresolved id leaves the raw input in place, so nothing else is checked.
 */
export function resolvedBagProblems(
  bag: Record<string, unknown>,
  descriptor: FieldConstraints | undefined,
  ctx: RuntimeCheckContext,
  current?: unknown,
) {
  const props = propsFrom(bag, hasUnionScope(descriptor) ? current : undefined)
  const references = referenceProblems(bag, descriptor, ctx, props)
  if (references.unresolved) return references
  return {
    unresolved: false,
    messages: [
      ...references.messages,
      ...lookupProblems(bag, descriptor, ctx.lookups, props),
      ...richTextBagProblems(bag, descriptor, ctx, props),
    ],
  }
}
