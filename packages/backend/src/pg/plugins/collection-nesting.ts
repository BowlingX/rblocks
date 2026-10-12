import {
  GraphQLError,
  Kind,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql'

const HINTS: Record<string, string> = {
  referencedItemsList:
    '; pass dot paths such as "category.parent" in pFields instead',
  ancestorsList: '; it already lists every item above',
}

function selects(
  field: string,
  selectionSet: SelectionSetNode,
  context: ValidationContext,
  seen: Set<string>,
): boolean {
  return selectionSet.selections.some((selection) => {
    if (selection.kind === Kind.FIELD) {
      return (
        selection.name.value === field ||
        (selection.selectionSet !== undefined &&
          selects(field, selection.selectionSet, context, seen))
      )
    }
    if (selection.kind === Kind.INLINE_FRAGMENT) {
      return selects(field, selection.selectionSet, context, seen)
    }
    const name = selection.name.value
    if (seen.has(name)) return false
    seen.add(name)
    const fragment = context.getFragment(name)
    return fragment
      ? selects(field, fragment.selectionSet, context, seen)
      : false
  })
}

const NoNestedExpansion: ValidationRule = (context) => ({
  Field(node) {
    const field = node.name.value
    const hint = HINTS[field]
    if (
      hint !== undefined &&
      node.selectionSet &&
      selects(field, node.selectionSet, context, new Set())
    ) {
      context.reportError(
        new GraphQLError(
          `${field} cannot be selected below another ${field}${hint}.`,
          { nodes: node },
        ),
      )
    }
  },
})

/** Rejects operations that select `CollectionItem.referencedItemsList` or `ancestorsList` anywhere below another field of the same name, e.g. through `references`, which would otherwise expand references as deep as a query nests them, and through self references without end. */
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
