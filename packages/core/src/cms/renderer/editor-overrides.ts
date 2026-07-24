export function applyEditorOverrides(
  props: Record<string, unknown>,
  overrides: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!overrides) return props
  let changed = false
  for (const key of Object.keys(overrides)) {
    if (!Object.is(props[key], overrides[key])) {
      changed = true
      break
    }
  }
  return changed ? { ...props, ...overrides } : props
}
