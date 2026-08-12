import type { Icon } from '@modelcontextprotocol/server'

import {
  BRAND_LIME_400,
  BRAND_LIME_700,
  brandMarkDataUri,
} from '@rblocks/core/brand'

export const BLOCKS_MCP_ICONS: readonly Icon[] = [
  {
    src: brandMarkDataUri({ fill: BRAND_LIME_400 }),
    mimeType: 'image/svg+xml',
    sizes: ['any'],
    theme: 'dark',
  },
  {
    src: brandMarkDataUri({ fill: BRAND_LIME_700 }),
    mimeType: 'image/svg+xml',
    sizes: ['any'],
    theme: 'light',
  },
]
