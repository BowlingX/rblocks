/** Sizes the CMS view and its loading skeleton share, so the skeleton opens at the remembered width and real row height. */
export const COLLECTION_LIST_PANE = {
  side: 'start',
  defaultWidth: 240,
  minWidth: 180,
  maxWidth: 420,
  storageKey: 'blocks:cms:collections-width',
} as const

export const COLLECTION_ROW_SIZE = 44
export const COLLECTION_ASSET_ROW_SIZE = 56
