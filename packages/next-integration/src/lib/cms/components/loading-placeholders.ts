import type { ExternalField } from '@rblocks/core/schema'

/** How many skeletons stand in for the entries an external field is still loading. */
export function loadingPlaceholders(
  field: ExternalField<readonly unknown[], unknown>,
  expected: number,
) {
  return field.status === 'loading'
    ? Math.max(0, expected - (field.data?.length ?? 0))
    : 0
}
