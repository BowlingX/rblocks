import { countBy, isPlainObject, omit } from 'es-toolkit'

type JsonObject = Record<string, unknown>

const defsOf = (schema: JsonObject) =>
  isPlainObject(schema['$defs']) ? (schema['$defs'] as JsonObject) : {}

/**
 * Moves the `$defs` of `schemas` to one map, so a definition several schemas carry is listed once;
 * their `$ref`s keep naming `#/$defs/<name>`. A name two schemas define differently stays in each.
 */
export function hoistDefs(schemas: readonly JsonObject[]) {
  const texts = new Map<string, Set<string>>()
  for (const schema of schemas) {
    for (const [name, def] of Object.entries(defsOf(schema))) {
      texts.set(name, (texts.get(name) ?? new Set()).add(JSON.stringify(def)))
    }
  }
  const $defs: JsonObject = {}
  const hoisted = schemas.map((schema) => {
    const own = Object.entries(defsOf(schema)).filter(([name, def]) => {
      if (texts.get(name)!.size > 1) return true
      $defs[name] = def
      return false
    })
    const rest = omit(schema, ['$defs'])
    return own.length > 0 ? { ...rest, $defs: Object.fromEntries(own) } : rest
  })
  return { schemas: hoisted, $defs }
}

/** Lists an `example` several entries share once in `examples`, leaving `{ "$ref": "#/examples/<key>" }` in each. */
export function exampleSharer(entries: readonly { example: unknown }[]) {
  const counts = countBy(entries, (entry) => JSON.stringify(entry.example))
  const keys = new Map<string, string>()
  const examples: JsonObject = {}
  const share = <T extends { example: unknown }>(entry: T): T => {
    const text = JSON.stringify(entry.example)
    if ((counts[text] ?? 0) < 2) return entry
    let key = keys.get(text)
    if (!key) {
      key = `e${keys.size + 1}`
      keys.set(text, key)
      examples[key] = entry.example
    }
    return { ...entry, example: { $ref: `#/examples/${key}` } }
  }
  return { share, examples }
}
