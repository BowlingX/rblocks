import { canonicalJson } from '#utils/canonical-json'

const SHARED_KEY = Symbol.for('@rblocks/process-shared')

/** One value per process for each `name` and `config`, shared by every copy of the calling module, such as the bundles Next.js dev builds and reloads separately; a changed `config` creates a new value. */
export function processShared<C, V>(
  name: string,
  config: C,
  create: (config: C) => V,
) {
  const holder = globalThis as { [SHARED_KEY]?: Map<string, unknown> }
  const shared = (holder[SHARED_KEY] ??= new Map())
  const key = `${name}:${canonicalJson(config)}`
  if (!shared.has(key)) shared.set(key, create(config))
  return shared.get(key) as V
}
