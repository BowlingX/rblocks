import type { Decorator } from '@storybook/react-vite'

import { FormDialog } from './form-dialog.js'

const noop = () => {}

/** Frames a titled `JsonForm` with a footer the way the app shows it; play functions query `document.body`. */
export const withFormDialog: Decorator = (Story) => (
  <FormDialog open onClose={noop} label="Form">
    <Story />
  </FormDialog>
)
