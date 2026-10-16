const CODE_LANGUAGE = /^[\w#+-]{1,32}$/u

/** A stored language becomes a `language-*` class, so only plain identifiers such as `ts` or `c++` reach the markup. */
export function isCodeLanguage(value: unknown): value is string {
  return typeof value === 'string' && CODE_LANGUAGE.test(value)
}
