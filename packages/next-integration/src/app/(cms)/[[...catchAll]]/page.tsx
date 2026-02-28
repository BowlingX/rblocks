// app/page.tsx
import { TestHocuspocus } from '@/components/cms/TestHocuspocus'
import { Editor } from '@/lib/components/editor/editor'
import { ThemeProvider } from '@/lib/components/ui/theme'
import { resolve } from '../preview/actions'

// This is the main Server Component for the page
export default async function Home({ params }: PageProps<'/[[...catchAll]]'>) {
  const t = await params
  const [id] = t.catchAll || []

  return (
    <ThemeProvider>
      <TestHocuspocus id={id}>
        <Editor resolve={resolve} />
      </TestHocuspocus>
    </ThemeProvider>
  )
}
