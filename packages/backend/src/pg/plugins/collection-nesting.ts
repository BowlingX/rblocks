import {
  GraphQLError,
  Kind,
  type SelectionNode,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql'

const SAME_PATHS =
  '; pass dot paths such as "category.parent" in pFields instead'
const ABOVE_LISTED = '; it already lists every item above'
const LISTED_ONLY = '; only the items a query lists read their referrers'
const NO_EXPANSION = '; items read through referencedBy do not expand'

/** Per expansion, the fields that may not sit below it, with the hint of the error. */
const NOT_BELOW: Record<string, ReadonlyMap<string, string>> = {
  referencedItemsList: new Map([
    ['referencedItemsList', SAME_PATHS],
    ['referencedBy', LISTED_ONLY],
  ]),
  ancestorsList: new Map([
    ['ancestorsList', ABOVE_LISTED],
    ['referencedBy', LISTED_ONLY],
  ]),
  collectionItemsBatch: new Map([['referencedBy', LISTED_ONLY]]),
  referencedBy: new Map([
    ['referencedItemsList', NO_EXPANSION],
    ['ancestorsList', NO_EXPANSION],
    ['referencedBy', NO_EXPANSION],
  ]),
}

function findBelow(
  fields: ReadonlyMap<string, string>,
  selectionSet: SelectionSetNode,
  context: ValidationContext,
  seen: Set<string>,
): string | undefined {
  for (const selection of selectionSet.selections) {
    const found = findIn(fields, selection, context, seen)
    if (found !== undefined) return found
  }
  return undefined
}

function findIn(
  fields: ReadonlyMap<string, string>,
  selection: SelectionNode,
  context: ValidationContext,
  seen: Set<string>,
): string | undefined {
  if (selection.kind === Kind.FIELD) {
    if (fields.has(selection.name.value)) return selection.name.value
    return selection.selectionSet
      ? findBelow(fields, selection.selectionSet, context, seen)
      : undefined
  }
  if (selection.kind === Kind.INLINE_FRAGMENT) {
    return findBelow(fields, selection.selectionSet, context, seen)
  }
  const name = selection.name.value
  const fragment = seen.has(name) ? undefined : context.getFragment(name)
  seen.add(name)
  return fragment
    ? findBelow(fields, fragment.selectionSet, context, seen)
    : undefined
}

const NoNestedExpansion: ValidationRule = (context) => ({
  Field(node) {
    const outer = node.name.value
    const fields = NOT_BELOW[outer]
    const inner =
      fields &&
      node.selectionSet &&
      findBelow(fields, node.selectionSet, context, new Set())
    if (!inner) return
    const below = inner === outer ? `another ${outer}` : outer
    const hint = fields.get(inner)
    context.reportError(
      new GraphQLError(`${inner} cannot be selected below ${below}${hint}.`, {
        nodes: node,
      }),
    )
  },
})

/** Rejects operations that nest collection expansions: `CollectionItem.referencedItemsList` or `ancestorsList` anywhere below another field of the same name, which would otherwise expand references as deep as a query nests them and through self references without end, `referencedBy` below any expansion or `collectionItemsBatch`, and any expansion below `referencedBy`. */
export const CollectionNestingPlugin: GraphileConfig.Plugin = {
  name: 'CollectionNestingPlugin',
  version: '0.0.1',
  grafserv: {
    middleware: {
      setPreset(next, event) {
        event.validationRules.push(NoNestedExpansion)
        return next()
      },
    },
  },
}
