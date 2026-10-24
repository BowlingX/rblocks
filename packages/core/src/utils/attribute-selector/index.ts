/** `[name="value"]` with the value run through `CSS.escape`, so an id taken from content or a peer can neither throw nor widen the selector. */
export function attributeSelector(name: string, value: string) {
  return `[${name}="${CSS.escape(value)}"]`
}
