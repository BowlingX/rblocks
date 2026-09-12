import type { UserRole } from '#gql/graphql.js'

/** Application roles, least to most privileged. */
export const ROLE_NAMES = [
  'user',
  'publisher',
  'admin',
] as const satisfies readonly UserRole[]

export type RoleName = (typeof ROLE_NAMES)[number]
