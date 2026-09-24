import { Globe, House, Languages, type LucideIcon } from 'lucide-react'

import { type TreeIconKey } from './tree-icon-keys.js'

export const TREE_ICONS: Record<TreeIconKey, LucideIcon> = {
  home: House,
  globe: Globe,
  languages: Languages,
}

export function isTreeIconKey(key: string): key is TreeIconKey {
  return Object.hasOwn(TREE_ICONS, key)
}

export function storedTreeIcon(key: string | null) {
  if (!key || !isTreeIconKey(key)) return null
  const Icon = TREE_ICONS[key]
  return <Icon />
}
