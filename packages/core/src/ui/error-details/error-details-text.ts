function errorTrace(error: unknown) {
  if (!(error instanceof Error)) return String(error)
  const header = `${error.name}: ${error.message}`
  const stack = error.stack ?? ''
  return stack.startsWith(header) ? stack : `${header}\n${stack}`.trimEnd()
}

/** Message, stack and React component stack of a caught error as one copyable text. */
export function errorDetailsText(
  error: unknown,
  componentStack?: string | null,
) {
  const trace = errorTrace(error)
  return componentStack
    ? `${trace}\n\nComponent stack:${componentStack}`
    : trace
}
