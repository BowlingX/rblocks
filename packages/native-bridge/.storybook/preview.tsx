import '@rblocks/core/style.css'
import '@rblocks/fixtures/storybook.css'
import {
  withIntl,
  withThemeProvider,
} from '@rblocks/core/internal/app/decorators.story-fixtures.jsx'
import {
  storyGlobalTypes,
  storyInitialGlobals,
  storyParameters,
} from '@rblocks/fixtures/storybook'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import addonVitest from '@storybook/addon-vitest'
import { definePreview } from '@storybook/react-vite'
import { configure } from 'storybook/test'

configure({ asyncUtilTimeout: 5000 })

export default definePreview({
  addons: [addonA11y(), addonDocs(), addonVitest()],
  decorators: [withIntl(), withThemeProvider],
  tags: ['autodocs'],
  globalTypes: storyGlobalTypes,
  initialGlobals: storyInitialGlobals,
  parameters: storyParameters,
})
