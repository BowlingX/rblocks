import type { AuditPublishDetailQuery as DetailData } from '#gql/graphql.js'

export type PublishDetail = NonNullable<DetailData['auditPublishDetail']>
export type ContentDiff = PublishDetail['contentDiffsList'][number]
export type DiffLayout = 'split' | 'unified'
