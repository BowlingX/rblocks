import * as Twoslash from 'fumadocs-twoslash/ui'
import {
  createFileSystemGeneratorCache,
  createGenerator,
} from 'fumadocs-typescript'
import { AutoTypeTable } from 'fumadocs-typescript/ui'
import defaultMdxComponents from 'fumadocs-ui/mdx'
import type { MDXComponents } from 'mdx/types'
import { FieldPreview, SchemaPreview } from '@/components/mdx/field-preview'
import { Mermaid } from '@/components/mdx/mermaid'
import {
  ArrayPreview,
  DiscriminatedUnionPreview,
  ExternalPreview,
  ObjectPreview,
} from '@/components/mdx/previews'

const generator = createGenerator({
  // set a cache, necessary for serverless platform like Vercel
  cache: createFileSystemGeneratorCache('.next/fumadocs-typescript'),
})

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    FieldPreview,
    SchemaPreview,
    ObjectPreview,
    ArrayPreview,
    DiscriminatedUnionPreview,
    ExternalPreview,
    Mermaid,
    ...Twoslash,
    AutoTypeTable: (props) => (
      <AutoTypeTable {...props} generator={generator} />
    ),

    ...components,
  }
}
