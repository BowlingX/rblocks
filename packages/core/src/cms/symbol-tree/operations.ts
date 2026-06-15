import { graphql } from '#gql'

export const CreateSymbolMutation = graphql(`
  mutation CreateSymbol(
    $symbolId: UUID!
    $data: Base64EncodedBinary!
    $name: String!
    $slug: String!
    $parentId: UUID
  ) {
    createSymbolWithDocument(
      input: {
        pSymbolId: $symbolId
        pData: $data
        pName: $name
        pSlug: $slug
        pParentId: $parentId
      }
    ) {
      result {
        rowId
        ... on Symbol {
          documentId
          slug
        }
      }
    }
  }
`)
