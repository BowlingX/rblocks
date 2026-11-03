import { HttpResponse } from 'msw/http'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  requestHold,
  sessionHandler,
  updateUserHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { SessionThemeProvider } from '#app/theme/session-theme-provider.jsx'
import { COLOR_SCHEME_KEY, THEME_KEY } from '#app/theme/stored-appearance.js'

import { AppearanceSection } from './appearance-section.js'

const updateUserRequests = fn()

const savedAppearance = () => ({
  ...ADMIN_SESSION,
  user: { ...ADMIN_SESSION.user, theme: 'light', colorScheme: 'cobalt' },
})

function serveAppearance(status: number) {
  const session = savedAppearance()
  return [
    sessionHandler(session),
    updateUserHandler(async ({ request }) => {
      const change = (await request.json()) as Partial<typeof session.user>
      updateUserRequests(change)
      if (status === 200) Object.assign(session.user, change)
      return HttpResponse.json({ status: status === 200 }, { status })
    }),
  ]
}

const meta = preview.meta({
  title: 'App/Settings/Appearance',
  component: AppearanceSection,
  decorators: adminStoryDecorators,
  beforeEach: () => {
    updateUserRequests.mockClear()
    localStorage.removeItem(THEME_KEY)
    localStorage.removeItem(COLOR_SCHEME_KEY)
  },
  render: () => (
    <SessionThemeProvider>
      <div
        style={{
          width: '28rem',
          padding: '1rem',
          background: 'var(--blocks-popover)',
        }}
      >
        <AppearanceSection />
      </div>
    </SessionThemeProvider>
  ),
})

async function findRadios(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const light = await canvas.findByRole('radio', { name: 'Light' })
  const cobalt = canvas.getByRole('radio', { name: 'Cobalt' })
  await waitFor(() => {
    expect(light).toHaveAttribute('aria-checked', 'true')
    expect(cobalt).toHaveAttribute('aria-checked', 'true')
  })
  return {
    dark: canvas.getByRole('radio', { name: 'Dark' }),
    cobalt,
    ember: canvas.getByRole('radio', { name: 'Ember' }),
  }
}

/** Starts from the saved session preference and saves every change. */
export const SavesSelection = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(...serveAppearance(200))
  },
  play: async ({ canvasElement }) => {
    const { dark, ember } = await findRadios(canvasElement)
    const themeRoot = dark.closest<HTMLElement>('[data-theme]')!

    await userEvent.click(dark)
    await userEvent.click(ember)

    await waitFor(() => {
      expect(themeRoot.dataset['theme']).toBe('dark')
      expect(themeRoot.dataset['colorScheme']).toBe('ember')
    })
    await waitFor(() => {
      expect(updateUserRequests).toHaveBeenCalledWith({ theme: 'dark' })
      expect(updateUserRequests).toHaveBeenCalledWith({ colorScheme: 'ember' })
    })
  },
})

/** A failed save restores the previous color scheme and reports the error. */
export const RevertsFailedSave = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(...serveAppearance(500))
  },
  play: async ({ canvasElement }) => {
    const { cobalt, ember } = await findRadios(canvasElement)

    await userEvent.click(ember)

    await within(document.body).findByText(
      "Couldn't save your appearance settings",
    )
    await waitFor(() => expect(cobalt).toHaveAttribute('aria-checked', 'true'))
  },
})

const colorSchemeSave = requestHold()

/** A session refresh that confirms only the earlier change keeps the later color scheme on screen. */
export const KeepsLatestChoiceAcrossRefreshes = meta.story({
  beforeEach: ({ msw }) => {
    const session = savedAppearance()
    colorSchemeSave.hold()
    msw.use(
      sessionHandler(session),
      updateUserHandler(async ({ request }) => {
        const change = (await request.json()) as Partial<typeof session.user>
        if (change.colorScheme) await colorSchemeSave.wait()
        Object.assign(session.user, change)
        return HttpResponse.json({ status: true })
      }),
    )
  },
  play: async ({ canvasElement }) => {
    const { dark, ember } = await findRadios(canvasElement)
    const themeRoot = dark.closest<HTMLElement>('[data-theme]')!
    const schemes: (string | undefined)[] = []
    const observer = new MutationObserver(() => {
      schemes.push(themeRoot.dataset['colorScheme'])
    })
    observer.observe(themeRoot, {
      attributes: true,
      attributeFilter: ['data-color-scheme'],
    })

    await userEvent.click(dark)
    await userEvent.click(ember)
    await waitFor(() => expect(localStorage.getItem(THEME_KEY)).toBe('dark'))
    colorSchemeSave.release()
    await waitFor(() =>
      expect(localStorage.getItem(COLOR_SCHEME_KEY)).toBe('ember'),
    )
    observer.disconnect()
    expect(schemes).toEqual(['ember'])
  },
})
