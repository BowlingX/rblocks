import { EditorDemo } from '@/components/demo/editor-demo'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  title: 'Try the editor',
  description:
    'Edit a page alongside two simulated collaborators and see how React components look in the canvas.',
  path: '/demo',
})

export default function DemoPage() {
  return <EditorDemo />
}
