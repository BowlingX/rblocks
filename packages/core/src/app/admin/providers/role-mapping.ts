import type { UserRole } from '#gql/graphql.js'

export interface RoleMappingRule {
  value: string
  role: UserRole
}

/** Form shape of the mapping; `rules` become the API's `map`. */
export interface RoleMappingForm {
  claim: string | undefined
  rules: RoleMappingRule[] | undefined
  default: UserRole | undefined
}

interface RoleMappingJson {
  claim: string
  map: Record<string, UserRole>
  default?: UserRole
}

export const EMPTY_MAPPING: RoleMappingForm = {
  claim: '',
  rules: [],
  default: undefined,
}

export function roleMappingFromJson(value: unknown): RoleMappingForm {
  if (!value || typeof value !== 'object') return EMPTY_MAPPING
  const json = value as Partial<RoleMappingJson>
  return {
    claim: json.claim ?? '',
    rules: Object.entries(json.map ?? {}).map(([rule, role]) => ({
      value: rule,
      role,
    })),
    default: json.default,
  }
}

/** The API's mapping; null without a claim, or without rules and a default role. Blank rules are dropped. */
export function roleMappingToJson({
  claim = '',
  rules = [],
  default: fallback,
}: RoleMappingForm = EMPTY_MAPPING) {
  const mapped = rules.filter((rule) => rule.value.trim())
  if (!claim.trim() || (mapped.length === 0 && !fallback)) return null
  return {
    claim: claim.trim(),
    map: Object.fromEntries(
      mapped.map((rule) => [rule.value.trim(), rule.role]),
    ),
    ...(fallback && { default: fallback }),
  }
}
