import type { Metadata } from 'next'

import { EditorDemo } from '@/components/home/editor-demo'

export const metadata: Metadata = {
  title: 'rblocks — the block editor that builds itself',
  description:
    'Schema-first, real-time block editing for React. Typed components, Yjs collaboration, and agents as first-class editors — watch one build this page live.',
  openGraph: {
    title: 'rblocks — the block editor that builds itself',
    description:
      'Schema-first, real-time block editing for React. Typed components, Yjs collaboration, and agents as first-class editors.',
    type: 'website',
  },
}

export default function HomePage() {
  return <EditorDemo />
}
