import type { MDXComponents } from 'mdx/types'

import * as Twoslash from 'fumadocs-twoslash/ui'
import {
  createFileSystemGeneratorCache,
  createGenerator,
} from 'fumadocs-typescript'
import { AutoTypeTable } from 'fumadocs-typescript/ui'
import { Accordions } from 'fumadocs-ui/components/accordion'
import { Step, Steps } from 'fumadocs-ui/components/steps'
import { Tab, Tabs } from 'fumadocs-ui/components/tabs'
import defaultMdxComponents from 'fumadocs-ui/mdx'

import { AppBadges } from '@/components/app-badges'
import { Accordion } from '@/components/mdx/accordion'
import { Mermaid } from '@/components/mdx/mermaid'
import { PreviewCard } from '@/components/mdx/preview-card'

const generator = createGenerator({
  cache: createFileSystemGeneratorCache('.next/fumadocs-typescript'),
})

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    Accordion,
    Accordions,
    AppBadges,
    Mermaid,
    PreviewCard,
    Step,
    Steps,
    Tab,
    Tabs,
    ...Twoslash,
    AutoTypeTable: (props) => (
      <AutoTypeTable {...props} generator={generator} />
    ),

    ...components,
  }
}
