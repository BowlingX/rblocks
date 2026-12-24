import { type ReactNode, useCallback, useState } from 'react'

import type { CreatedNode } from '#cms/tree-core'

import { WorkspaceConfigProvider } from '#app/workspace-config.jsx'
import { StoryApolloProvider } from '#cms/apollo/apollo-provider.story-fixtures.jsx'

import { siteConfig } from './site.story-fixtures.js'

/** Site configuration around a create popover, and what it created last. */
export function CreateDocumentFrame({
  children,
}: {
  children: (onCreated: (node: CreatedNode) => void) => ReactNode
}) {
  const [created, setCreated] = useState<string>()
  const handleCreated = useCallback(
    ({ rowId }: CreatedNode) => setCreated(rowId),
    [],
  )
  return (
    <StoryApolloProvider>
      <WorkspaceConfigProvider value={siteConfig}>
        <div style={{ width: '40rem', height: '36rem' }}>
          {children(handleCreated)}
          {created && <p>Created {created}</p>}
        </div>
      </WorkspaceConfigProvider>
    </StoryApolloProvider>
  )
}
