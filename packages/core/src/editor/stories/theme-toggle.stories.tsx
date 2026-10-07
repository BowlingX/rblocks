'use client'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Editor } from '#editor'
import { ThemeProvider } from '#ui/theme'

import { createBannerDoc } from './collab.story-fixtures.js'
import { awaitCanvasReady } from './dnd-test-utils.js'
import { storyComponentRegistry } from './dnd.story-fixtures.js'

const meta = preview.meta({
  title: 'Editor/Theme Toggle',
  parameters: { layout: 'fullscreen' },
})

const doc = createBannerDoc()

/**
 * The floating bar's scheme toggle switches an uncontrolled ThemeProvider
 * between light and dark, and every canvas iframe mirrors the resolved
 * scheme onto its root element for `.dark` styling.
 */
export const TogglesCanvasColorScheme = meta.story({
  render: () => (
    <ThemeProvider>
      <Editor registry={storyComponentRegistry} doc={doc} />
    </ThemeProvider>
  ),
  play: async ({ canvasElement }) => {
    const [bannerId] = doc.getChildren('root')
    const { iframe } = await awaitCanvasReady(canvasElement, bannerId!)
    const canvas = within(canvasElement)
    const root = iframe.contentDocument!.documentElement

    const toggle = canvas.getByRole('button', { name: 'Toggle dark mode' })

    await userEvent.click(toggle)
    await waitFor(() => {
      expect(root.classList.contains('dark')).toBe(true)
      expect(root.style.colorScheme).toBe('dark')
    })

    await userEvent.click(toggle)
    await waitFor(() => {
      expect(root.classList.contains('light')).toBe(true)
      expect(root.style.colorScheme).toBe('light')
    })
  },
})

/** Canvas iframes carry the editor's color scheme preset on their root element. */
export const MirrorsColorSchemePreset = meta.story({
  render: () => (
    <ThemeProvider colorScheme="ember">
      <Editor registry={storyComponentRegistry} doc={doc} />
    </ThemeProvider>
  ),
  play: async ({ canvasElement }) => {
    const [bannerId] = doc.getChildren('root')
    const { iframe } = await awaitCanvasReady(canvasElement, bannerId!)
    await waitFor(() => {
      expect(
        iframe.contentDocument!.documentElement.dataset['colorScheme'],
      ).toBe('ember')
    })
  },
})
