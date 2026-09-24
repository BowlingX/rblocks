/** Icon keys a tree node may store in its `icon` column; null means the type default. */
export const TREE_ICON_KEYS = ['home', 'globe', 'languages'] as const

export type TreeIconKey = (typeof TREE_ICON_KEYS)[number]
