import {
  rehypeCodeDefaultOptions,
  remarkMdxMermaid,
} from 'fumadocs-core/mdx-plugins'
import { defineConfig } from 'fumadocs-mdx/config'
import { transformerTwoslash } from 'fumadocs-twoslash'

const isDevelopment = process.env.NODE_ENV === 'development'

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
    },
  },
})
