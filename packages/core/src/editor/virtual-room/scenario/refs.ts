import { parseRefAddress } from '#cms'

export interface RefRegistry {
  set: (alias: string, nodeId: string) => void
  resolve: (ref: string) => string | null
}

export function createRefRegistry(): RefRegistry {
  const aliases = new Map<string, string>()

  return {
    set(alias, nodeId) {
      aliases.set(alias, nodeId)
    },
    resolve(ref) {
      const parsed = parseRefAddress(ref)
      if (!parsed) return ref
      const nodeId = aliases.get(parsed.ref)
      if (!nodeId) return null
      return parsed.slot ? `${nodeId}:${parsed.slot}` : nodeId
    },
  }
}
