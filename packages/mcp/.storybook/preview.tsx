/// <reference types="msw-storybook-addon/types" />
import '@rblocks/core/style.css'
import '@rblocks/core/storybook/preview.css'
import {
  storyGlobalTypes,
  storyParameters,
  withIntl,
  withMsw,
  withThemeProvider,
} from '@rblocks/core/storybook/preview.story-fixtures.jsx'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import addonVitest from '@storybook/addon-vitest'
import { definePreview } from '@storybook/react-vite'
import { configure } from 'storybook/test'

import { messages as de } from '#app/intl/locales/de.js'
import { messages as en } from '#app/intl/locales/en.js'

configure({ asyncUtilTimeout: 5000 })

export default definePreview({
  addons: [withMsw(), addonA11y(), addonDocs(), addonVitest()],
  decorators: [withIntl({ en, de }), withThemeProvider],
  tags: ['autodocs'],
  globalTypes: storyGlobalTypes,
  parameters: storyParameters,
})
