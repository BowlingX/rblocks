import * as Y from 'yjs'
import { createExampleDocument } from '@/lib/cms/example'
import { componentRegistry } from '@/lib/cms/registry'
import { exampleResolvers } from '@/lib/cms/resolvers/weather'
import { StaticPageRenderer, serializeDocument } from '@/lib/cms/static'
import { refetch } from './actions'

export default async function PreviewPage() {
  const ydoc = new Y.Doc()
  const { doc } = createExampleDocument(ydoc)

  if (!doc) {
    return <p>Failed to create example document</p>
  }

  const staticDoc = serializeDocument(doc)

  return (
    <main>
      <StaticPageRenderer
        document={staticDoc}
        registry={componentRegistry}
        resolvers={exampleResolvers}
        services={{ fetch }}
        refetch={refetch}
      />
    </main>
  )
}
