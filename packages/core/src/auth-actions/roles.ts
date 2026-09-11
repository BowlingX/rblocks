/** Application roles, least to most privileged. */
export const ROLE_NAMES = ['user', 'publisher', 'admin'] as const

export type RoleName = (typeof ROLE_NAMES)[number]
