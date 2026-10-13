export function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}
