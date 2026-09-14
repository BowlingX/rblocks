/// <reference types="msw-storybook-addon/types" />
// preamble.css declares the layer order, so it has to land before any module CSS.
import '#preamble.css'
import '@rblocks/fixtures/storybook.css'
import addonPerformance from '@github-ui/storybook-addon-performance-panel'
import {
  storyGlobalTypes,
  storyParameters,
  withIntl,
  withMsw,
  withThemeProvider,
} from '@rblocks/fixtures/storybook'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import addonVitest from '@storybook/addon-vitest'
import { definePreview } from '@storybook/react-vite'
import { HttpResponse, http } from 'msw'
import addonRtl from 'storybook-addon-rtl'
import { configure } from 'storybook/test'

import '#ui/theme/color-schemes/olive.css'
import '#ui/theme/color-schemes/mauve.css'
import '#ui/theme/color-schemes/cobalt.css'
import '#ui/theme/color-schemes/ink.css'

function assetPlaceholderSvg(id: string) {
  let hue = 0
  for (const char of id) hue = (hue * 31 + (char.codePointAt(0) ?? 0)) % 360
  const stopA = `hsl(${hue} 70% 55%)`
  const stopB = `hsl(${(hue + 60) % 360} 70% 40%)`
  const sun = `hsl(${hue} 80% 85%)`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stopA}"/><stop offset="1" stop-color="${stopB}"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/><circle cx="96" cy="36" r="14" fill="${sun}"/></svg>`
}

// Increase the default timeout for CI runners
configure({ asyncUtilTimeout: 5000 })

export default definePreview({
  addons: [
    withMsw(
      http.get('*/api/assets/:id/proxy/*', ({ params }) =>
        HttpResponse.text(assetPlaceholderSvg(String(params['id'])), {
          headers: { 'Content-Type': 'image/svg+xml' },
        }),
      ),
    ),
    addonA11y(),
    addonDocs(),
    addonRtl(),
    addonVitest(),
    addonPerformance(),
  ],
  decorators: [withIntl(), withThemeProvider],
  tags: ['autodocs'],
  globalTypes: {
    ...storyGlobalTypes,
    colorScheme: {
      description: 'Color scheme for components',
      defaultValue: 'default',
      toolbar: {
        title: 'Colors (default)',
        icon: 'category',
        items: [
          { value: 'default', title: 'Default (lime)' },
          { value: 'cobalt', title: 'Cobalt' },
          { value: 'ink', title: 'Ink' },
          { value: 'olive', title: 'Olive' },
          { value: 'mauve', title: 'Mauve' },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: storyParameters,
})
