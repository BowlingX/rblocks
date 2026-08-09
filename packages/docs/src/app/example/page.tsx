import type { Metadata } from 'next'

import { EditorDemo } from '@/components/example/editor-demo'

export const metadata: Metadata = {
  title: 'Example — rblocks builds its own page',
  description:
    'Schema-first, real-time block editing for React. Typed components, Yjs collaboration, and agents as first-class editors — watch one build this page live.',
  openGraph: {
    title: 'Example — rblocks builds its own page',
    description:
      'Schema-first, real-time block editing for React. Typed components, Yjs collaboration, and agents as first-class editors.',
    type: 'website',
  },
}

export default function ExamplePage() {
  return <EditorDemo />
}
