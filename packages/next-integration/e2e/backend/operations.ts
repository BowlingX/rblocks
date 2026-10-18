import type * as Query from '../../../core/src/cms/static/__mocks__/msw'

// Use the generated MSW types: these describe wire responses without fragment masking.
export type Operations = {
  PreviewAccess: [Query.PreviewAccessQuery, Query.PreviewAccessQueryVariables]
  AssetDelivery: [Query.AssetDeliveryQuery, Query.AssetDeliveryQueryVariables]
  FetchDocumentVariants: [
    Query.FetchDocumentVariantsQuery,
    Query.FetchDocumentVariantsQueryVariables,
  ]
  FetchDraftPageBySlug: [
    Query.FetchDraftPageBySlugQuery,
    Query.FetchDraftPageBySlugQueryVariables,
  ]
  FetchPublishedPageBySlug: [
    Query.FetchPublishedPageBySlugQuery,
    Query.FetchPublishedPageBySlugQueryVariables,
  ]
  FetchDraftSymbolBySlug: [
    Query.FetchDraftSymbolBySlugQuery,
    Query.FetchDraftSymbolBySlugQueryVariables,
  ]
  FetchPublishedSymbolBySlug: [
    Query.FetchPublishedSymbolBySlugQuery,
    Query.FetchPublishedSymbolBySlugQueryVariables,
  ]
  ContentDocumentItemsBatch: [
    Query.ContentDocumentItemsBatchQuery,
    Query.ContentDocumentItemsBatchQueryVariables,
  ]
  ContentCollectionItemsBatch: [
    Query.ContentCollectionItemsBatchQuery,
    Query.ContentCollectionItemsBatchQueryVariables,
  ]
  ContentCollectionItems: [
    Query.ContentCollectionItemsQuery,
    Query.ContentCollectionItemsQueryVariables,
  ]
}

export type BackendCall<Name extends keyof Operations = keyof Operations> = {
  [Operation in Name]: {
    operation: Operation
    variables: Operations[Operation][1]
    authorization: string | null
  }
}[Name]

export interface BackendContext {
  state: { revoked: boolean; signedIn: boolean }
  calls: BackendCall[]
  renewals: { site: string; token: string }[]
}
