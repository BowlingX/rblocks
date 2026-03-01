import { DemoComponent } from '@rblocks/core/ui/demo-component'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { TestHocuspocus } from '@/components/cms/TestHocuspocus'
import { resolve } from '../preview/actions'
import { CmsEditor } from './cms-editor'

export default async function Home({ params }: PageProps<'/[[...catchAll]]'>) {
  const t = await params
  const [id] = t.catchAll || []

  return (
    <ThemeProvider>
      <TestHocuspocus id={id}>
        <CmsEditor resolve={resolve} />
      </TestHocuspocus>
    </ThemeProvider>
  )
}
