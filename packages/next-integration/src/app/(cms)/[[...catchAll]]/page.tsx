import '@rblocks/core/style.css'
import { ThemeProvider } from '@rblocks/core/ui/theme'

import { TestHocuspocus } from '@/components/cms/TestHocuspocus'

import { resolve } from '../preview/actions'
import { CmsEditor } from './cms-editor'

export default async function Home({ params }: PageProps<'/[[...catchAll]]'>) {
  const t = await params
  const id = t.catchAll?.[0] ?? ''

  return (
    <ThemeProvider>
      <TestHocuspocus id={id}>
        <CmsEditor resolve={resolve} />
      </TestHocuspocus>
    </ThemeProvider>
  )
}
