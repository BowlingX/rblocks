import type { CliModule, GroupSpec } from '#cli/lib/dispatch.js'

export interface LoadedCommand {
  path: string
  help: string
}

interface GroupModule extends CliModule {
  spec?: GroupSpec
}

/** Loads every command of a registry, groups included. */
export async function walkRegistry(spec: GroupSpec): Promise<LoadedCommand[]> {
  const loaded = await Promise.all(
    Object.entries(spec.commands).map(async ([name, entry]) => {
      const mod: GroupModule = await entry.load()
      const self = { path: `${spec.path} ${name}`, help: mod.help }
      const nested = mod.spec ? await walkRegistry(mod.spec) : []
      return [self].concat(nested)
    }),
  )
  return loaded.flat()
}

export function aliasTargets(spec: GroupSpec): string[] {
  return Object.values(spec.aliases ?? {}).map((path) => `${spec.path} ${path}`)
}
