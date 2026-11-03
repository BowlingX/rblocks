/** A field node-postgres sets on a database error, such as its SQLSTATE `code` or the `constraint` it names. */
export function pgErrorField(
  error: unknown,
  field: 'code' | 'constraint',
): unknown {
  return typeof error === 'object' && error !== null
    ? Reflect.get(error, field)
    : undefined
}
