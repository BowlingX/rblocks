import type { CliModule, GroupSpec } from '#cli/lib/dispatch.js'

export interface LoadedCommand {
  path: string
  help: string
}

interface GroupModule extends CliModule {
  spec?: GroupSpec
}

/** Loads every command of a registry, groups included. */
export async function walkRegistry(
  spec: GroupSpec,
  root: string,
): Promise<LoadedCommand[]> {
  const loaded = await Promise.all(
    Object.entries(spec.commands).map(async ([name, entry]) => {
      const mod: GroupModule = await entry.load()
      const path = `${root} ${name}`
      const nested = mod.spec ? await walkRegistry(mod.spec, path) : []
      return [{ path, help: mod.help(path) }].concat(nested)
    }),
  )
  return loaded.flat()
}

export function aliasTargets(spec: GroupSpec, root: string): string[] {
  return Object.values(spec.aliases ?? {}).map((path) => `${root} ${path}`)
}
