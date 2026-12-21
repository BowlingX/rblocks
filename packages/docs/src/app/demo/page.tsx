import type { Metadata } from 'next'

import { EditorDemo } from '@/components/demo/editor-demo'

const title = 'Try the rblocks editor'
const description =
  'Edit a page alongside two simulated collaborators and see how React components look in the canvas.'

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    type: 'website',
  },
}

export default function DemoPage() {
  return <EditorDemo />
}
