/// <reference types="msw-storybook-addon/types" />
// preamble.css declares the layer order, so it has to land before any module CSS.
import '#preamble.css'
import '@rblocks/fixtures/storybook.css'
import addonPerformance from '@github-ui/storybook-addon-performance-panel'
import {
  storyGlobalTypes,
  storyInitialGlobals,
  storyParameters,
  withMsw,
} from '@rblocks/fixtures/storybook'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import addonVitest from '@storybook/addon-vitest'
import { definePreview } from '@storybook/react-vite'
import { graphql } from 'msw/graphql'
import { HttpResponse, http } from 'msw/http'
import { configure } from 'storybook/test'

import '#ui/theme/color-schemes/all.css'
import { withIntl, withThemeProvider } from '#app/decorators.story-fixtures.jsx'
import { COLOR_SCHEMES } from '#ui/theme/color-schemes'

function assetPlaceholderSvg(id: string) {
  let hue = 0
  for (const char of id) hue = (hue * 31 + (char.codePointAt(0) ?? 0)) % 360
  const stopA = `hsl(${hue} 70% 55%)`
  const stopB = `hsl(${(hue + 60) % 360} 70% 40%)`
  const sun = `hsl(${hue} 80% 85%)`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stopA}"/><stop offset="1" stop-color="${stopB}"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/><circle cx="96" cy="36" r="14" fill="${sun}"/></svg>`
}

const quietSubscriptions = graphql
  .link('/api/graphql')
  .subscription(/.*/u, () => {})

// Increase the default timeout for CI runners
configure({
  asyncUtilTimeout: 5000,
  getElementError: (message) =>
    Object.assign(new Error(message ?? ''), {
      name: 'TestingLibraryElementError',
    }),
})

export default definePreview({
  addons: [
    withMsw(
      http.get('*/api/assets/:id/proxy/*', ({ params }) =>
        HttpResponse.text(assetPlaceholderSvg(String(params['id'])), {
          headers: { 'Content-Type': 'image/svg+xml' },
        }),
      ),
      quietSubscriptions,
    ),
    addonA11y(),
    addonDocs(),
    addonVitest(),
    addonPerformance(),
  ],
  decorators: [withIntl(), withThemeProvider],
  tags: ['autodocs'],
  globalTypes: {
    ...storyGlobalTypes,
    colorScheme: {
      description: 'Color scheme for components',
      toolbar: {
        title: 'Colors (default)',
        icon: 'category',
        items: COLOR_SCHEMES.map((value) => ({
          value,
          title:
            value === 'default'
              ? 'Default (lime)'
              : value[0]!.toUpperCase() + value.slice(1),
        })),
        dynamicTitle: true,
      },
    },
    direction: {
      description: 'Text direction for components',
      toolbar: {
        title: 'Direction',
        icon: 'transfer',
        items: [
          { value: 'ltr', title: 'Left to right' },
          { value: 'rtl', title: 'Right to left' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    ...storyInitialGlobals,
    colorScheme: 'default',
    direction: 'ltr',
  },
  parameters: storyParameters,
})
