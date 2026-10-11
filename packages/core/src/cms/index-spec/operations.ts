import { graphql } from '#gql/gql.js'

export const SyncContentIndexSpecMutation = graphql(`
  mutation SyncContentIndexSpec($spec: JSON!) {
    syncContentIndexSpec(input: { spec: $spec }) {
      changed
    }
  }
`)
