import type { AuditPublishDetailQuery as DetailData } from '#gql/graphql.js'

export type PublishDetail = NonNullable<DetailData['auditPublishDetail']>
