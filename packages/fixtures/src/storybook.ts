/// <reference types="vite/client" />
import type { definePreview } from '@storybook/react-vite'
import type { RequestHandler } from 'msw'

import addonMsw from 'msw-storybook-addon'
import { setupWorker } from 'msw/browser'

type PreviewInput = Parameters<typeof definePreview>[0]

/** Replaces `navigator.clipboard` so a story can assert what was copied. */
export function stubClipboard(writeText: (text: string) => unknown) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
}

/** The msw worker every story may add handlers to through `beforeEach({ msw })`. */
export function withMsw(...handlers: RequestHandler[]) {
  return addonMsw(async () => {
    const worker = setupWorker(...handlers)
    await worker.start({
      onUnhandledRequest: 'bypass',
      quiet: true,
      serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    })
    return worker
  })
}

export const storyGlobalTypes: NonNullable<PreviewInput['globalTypes']> = {
  locale: {
    description: 'Locale for components',
    defaultValue: 'en',
    toolbar: {
      title: 'Locale',
      icon: 'globe',
      items: [
        { value: 'en', title: 'English' },
        { value: 'de', title: 'Deutsch' },
      ],
      dynamicTitle: true,
    },
  },
  theme: {
    description: 'Global theme for components',
    defaultValue: 'system',
    toolbar: {
      title: 'Theme',
      icon: 'paintbrush',
      items: [
        { value: 'light', title: 'Light' },
        { value: 'dark', title: 'Dark' },
        { value: 'system', title: 'System (default)' },
      ],
      dynamicTitle: true,
    },
  },
}

export const storyParameters = {
  layout: 'centered' as const,
  controls: {
    matchers: {
      color: /(background|color)$/iu,
      date: /Date$/iu,
    },
  },
  backgrounds: { disable: true },
  a11y: {
    test: 'error' as const,
    // base-ui's popover/menu/combobox focus guards are aria-hidden +
    // focusable by design; axe's aria-hidden-focus is a known false-positive
    // for focus-trap guards.
    config: { rules: [{ id: 'aria-hidden-focus', enabled: false }] },
  },
}
