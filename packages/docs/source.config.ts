import {
  rehypeCodeDefaultOptions,
  remarkMdxMermaid,
} from 'fumadocs-core/mdx-plugins'
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema'
import { defineConfig, defineDocs } from 'fumadocs-mdx/config'
import { transformerTwoslash } from 'fumadocs-twoslash'

import { processHoverInfo } from '@/lib/twoslash-hover'

const isDevelopment = process.env.NODE_ENV === 'development'

// You can customise Zod schemas for frontmatter and `meta.json` here
// see https://fumadocs.dev/docs/mdx/collections
export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
})

export default defineConfig({
  // Route handlers compile every page a second time; `next build` wipes .next/mdx, so entries never outlive a build
  experimentalBuildCache: '.next/mdx',
  mdxOptions: {
    remarkPlugins: [remarkMdxMermaid],
    rehypeCodeOptions: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      transformers: [
        ...(rehypeCodeDefaultOptions.transformers ?? []),
        transformerTwoslash({
          // FIXME: Remove when https://github.com/fuma-nama/fumadocs/issues/3672 is fixed
          rendererRich: { processHoverInfo },
          twoslashOptions: {
            compilerOptions: {
              // Twoslash ignores tsconfig.json; these must be set explicitly
              moduleResolution: 'bundler',
              // Builds resolve core's dist .d.ts; type-checking its sources doubles the memory of every loader worker
              customConditions: isDevelopment ? ['development'] : [],
              jsx: 'react-jsx',
            },
          },
        }),
      ],
      // important: Shiki doesn't support lazy loading languages for codeblocks in Twoslash popups
      // make sure to define them first (e.g. the common ones)
      langs: ['js', 'jsx', 'ts', 'tsx'],
    },
  },
})
