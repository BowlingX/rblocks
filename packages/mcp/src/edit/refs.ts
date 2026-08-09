import { isRefAddress, parseRefAddress } from '@rblocks/core/cms'

export { isRefAddress, parseRefAddress as parseRefParent }

export function resolveRefParent(
  parent: string,
  refs: ReadonlyMap<string, string>,
): string | null {
  const parsed = parseRefAddress(parent)
  if (!parsed) return parent
  if (!parsed.slot) return null
  const nodeId = refs.get(parsed.ref)
  return nodeId ? `${nodeId}:${parsed.slot}` : null
}
