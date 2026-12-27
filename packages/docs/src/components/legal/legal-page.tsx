import type { MDXContent } from 'mdx/types'

import defaultMdxComponents from 'fumadocs-ui/mdx'

import { TextPage } from '../text-page'

interface LegalPageProps {
  title: string
  Text: MDXContent
}

export function LegalPage({ title, Text }: LegalPageProps) {
  return (
    <TextPage title={title}>
      <div className="prose mt-6 [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-lg">
        <Text components={defaultMdxComponents} />
      </div>
    </TextPage>
  )
}
