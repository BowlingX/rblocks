import { EditorDemo } from '@/components/demo/editor-demo'
import { pageMetadata } from '@/lib/metadata'

const description =
  'Edit a page alongside two simulated collaborators and see how React components look in the canvas.'

export const metadata = pageMetadata({
  title: 'Try the editor',
  description,
  path: '/demo',
})

export default function DemoPage() {
  return (
    <>
      <header className="sr-only">
        <h1>Try the reactive blocks editor</h1>
        <p>{description}</p>
      </header>
      <EditorDemo />
    </>
  )
}
