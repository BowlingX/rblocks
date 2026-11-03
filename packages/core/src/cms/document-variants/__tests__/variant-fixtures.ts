import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

export const VARIANT_DOCUMENT_ID = '00000000-0000-0000-0000-00000000aaaa'

type VariantSeed = Partial<DocumentVariantData> &
  Pick<DocumentVariantData, 'rowId' | 'orderIndex'>

/** A draft variant of `VARIANT_DOCUMENT_ID` named after its row id, without a schedule. */
export function makeVariant(seed: VariantSeed): DocumentVariantData {
  return {
    __typename: 'DocumentVariant',
    documentId: VARIANT_DOCUMENT_ID,
    displayName: seed.rowId,
    startAt: null,
    endAt: null,
    status: 'draft',
    ...seed,
  }
}
