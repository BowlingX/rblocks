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

export function roleMappingToJson(
  form: RoleMappingForm | undefined,
): RoleMappingJson | null {
  const claim = form?.claim?.trim() ?? ''
  const rules = (form?.rules ?? []).filter((rule) => rule.value.trim())
  if (!claim || (rules.length === 0 && !form?.default)) return null
  return {
    claim,
    map: Object.fromEntries(
      rules.map((rule) => [rule.value.trim(), rule.role]),
    ),
    ...(form?.default ? { default: form.default } : {}),
  }
}
