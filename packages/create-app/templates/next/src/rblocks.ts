import { defineApp } from '@rblocks/next'

import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'

export const app = defineApp({
  componentRegistry,
  documentTypeRegistry,
  resolve,
  mcp: { resourceName: '{{APP_NAME}}' },
})
