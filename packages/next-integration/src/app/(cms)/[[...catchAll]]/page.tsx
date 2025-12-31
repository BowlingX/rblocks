// app/page.tsx
import React from 'react'
import { getTree } from '@/lib/cms-data'
import { renderNode } from '@/lib/cms-renderer'
import { cmsComponents } from '@/lib/components' // Import the component map
import {
  DocumentConsumer,
  TestHocuspocus,
} from '@/components/cms/TestHocuspocus'
import { IframeEditorPOC } from '@/lib/components/tests/IFrameMock'
import InfiniteCanvas from '@/lib/components/ui/canvas/infinite-canvas'

// This is the main Server Component for the page
export default async function Home({ params }: PageProps<'/[[...catchAll]]'>) {
  console.log('RSC: Rendering Page /')
  const cmsTree = await getTree()

  const t = await params
  const [id] = t.catchAll || []

  // Render the entire page structure recursively
  // Pass the component map to the renderer
  const cmsContent = await renderNode(cmsTree, cmsComponents)

  return (
    <main>
      <h1>My CMS Page (Rendered with RSCs)</h1>
      {/*<TestHocuspocus id={id}>
        <DocumentConsumer />
      </TestHocuspocus>*/}
      <InfiniteCanvas>
        <IframeEditorPOC />
      </InfiniteCanvas>
      <br />
      <br />
      {/* The rendered CMS content
      <InfiniteCanvas>
        <IFrame>{cmsContent}</IFrame>
      </InfiniteCanvas>*/}
    </main>
  )
}
