import { StaticPageRenderer, serializeDocument } from '@rblocks/core/cms/static'
import { createExampleDoc } from '../../lib/example-document'
import { componentRegistry } from '../../lib/registry'

export default async function PreviewPage() {
  const { doc } = createExampleDoc()
  const staticDoc = serializeDocument(doc)

  return (
    <main className="mx-auto max-w-2xl p-8">
      <StaticPageRenderer document={staticDoc} registry={componentRegistry} />
    </main>
  )
}
