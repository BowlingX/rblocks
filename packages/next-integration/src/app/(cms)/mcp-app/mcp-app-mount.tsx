'use client'

import type { ResolveAction } from '@rblocks/core/cms'

import { McpApp } from '@rblocks/mcp/app'

import { componentRegistry } from '@/lib/cms/registry'
import { linkHref } from '@/lib/cms/routing'
import { EDITOR_PATH } from '@/lib/paths'

export function McpAppMount({ resolve }: { resolve: ResolveAction }) {
  return (
    <McpApp
      registry={componentRegistry}
      resolve={resolve}
      resolveDocumentHref={linkHref}
      editorUrl={EDITOR_PATH}
    />
  )
}
