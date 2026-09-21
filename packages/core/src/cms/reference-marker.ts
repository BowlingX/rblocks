export function isReferenceMarker(
  value: unknown,
  marker: string,
): value is { id: string } {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return candidate[marker] === true && typeof candidate['id'] === 'string'
}
