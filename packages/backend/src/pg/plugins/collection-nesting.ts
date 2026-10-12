import {
  GraphQLError,
  Kind,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql'

const FIELD = 'referencedItemsList'

function selects(
  selectionSet: SelectionSetNode,
  context: ValidationContext,
  seen: Set<string>,
): boolean {
  return selectionSet.selections.some((selection) => {
    if (selection.kind === Kind.FIELD) {
      return (
        selection.name.value === FIELD ||
        (selection.selectionSet !== undefined &&
          selects(selection.selectionSet, context, seen))
      )
    }
    if (selection.kind === Kind.INLINE_FRAGMENT) {
      return selects(selection.selectionSet, context, seen)
    }
    const name = selection.name.value
    if (seen.has(name)) return false
    seen.add(name)
    const fragment = context.getFragment(name)
    return fragment ? selects(fragment.selectionSet, context, seen) : false
  })
}

const NoNestedReferencedItems: ValidationRule = (context) => ({
  Field(node) {
    if (
      node.name.value === FIELD &&
      node.selectionSet &&
      selects(node.selectionSet, context, new Set())
    ) {
      context.reportError(
        new GraphQLError(
          `${FIELD} cannot be selected below another ${FIELD}; pass dot paths such as "category.parent" in pFields instead.`,
          { nodes: node },
        ),
      )
    }
  },
})

/** Rejects operations that select `CollectionItem.referencedItemsList` anywhere below another one, e.g. through `references`, which would otherwise expand references as deep as a query nests them, and through self references without end. */
export const CollectionNestingPlugin: GraphileConfig.Plugin = {
  name: 'CollectionNestingPlugin',
  version: '0.0.1',
  grafserv: {
    middleware: {
      setPreset(next, event) {
        event.validationRules.push(NoNestedReferencedItems)
        return next()
      },
    },
  },
}
