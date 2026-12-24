import { graphql } from '#gql'

export const CheckTreeSlugQuery = graphql(`
  query CheckTreeSlug($tree: TreeKind!, $slug: String!, $parentId: UUID) {
    checkTreeSlug(pTree: $tree, pSlug: $slug, pParentId: $parentId) {
      slugPath
      problem
      holderName
    }
  }
`)
