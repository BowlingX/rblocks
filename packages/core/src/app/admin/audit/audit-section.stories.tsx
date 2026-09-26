import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import {
  SAMPLE_PUBLISH_DETAIL,
  adminHandlers,
} from '../__fixtures__/admin-story-mocks.js'
import {
  adminSectionDecorators,
  rowActionsButton,
} from '../__fixtures__/admin-story-providers.jsx'
import { AuditSection } from './audit-section.js'

const handlers = [sessionHandler(ADMIN_SESSION), ...adminHandlers()]

/** The audit timeline for administrators, filterable by type, action, user and date, with per-document publish diffs. */
const meta = preview.meta({
  title: 'App/Admin/AuditSection',
  component: AuditSection,
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    msw.use(...handlers)
  },
  decorators: adminSectionDecorators,
})

/** Publish, page, symbol, asset, user and settings events in one list; page and symbol targets link into the editor; machine clients are marked. */
export const List = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Autumn campaign')
    await expect(canvas.getByText('Publish applied')).toBeInTheDocument()
    await expect(canvas.getByText('Role changed')).toBeInTheDocument()
    await expect(canvas.getByText('System')).toBeInTheDocument()
    await expect(
      canvas.getByTitle('Deploy hook (machine client)'),
    ).toBeInTheDocument()
    await expect(canvas.getByText('via Claude')).toBeInTheDocument()
    await expect(
      canvas.getByRole('link', { name: 'About us · Default' }),
    ).toHaveAttribute('href', '#/documents/node-about')
    await expect(canvas.getAllByText('company/about-us')).toHaveLength(2)
    await expect(canvas.getByLabelText('Folder')).toBeInTheDocument()
    await expect(canvas.getByText('Draft')).toBeInTheDocument()
    await expect(canvas.getByText('10 events')).toBeInTheDocument()
  },
})

/** Choosing a type sends it to the backend and narrows the list. */
export const FilterByKind = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Autumn campaign')
    await userEvent.click(
      canvas.getByRole('combobox', { name: 'Filter by type' }),
    )
    await userEvent.click(await body.findByRole('option', { name: 'Page' }))
    await canvas.findByText('3 events')
    await expect(canvas.queryByText('Autumn campaign')).not.toBeInTheDocument()
    await expect(canvas.getByText('About us · Autumn')).toBeInTheDocument()
    await expect(canvas.getByText('Pricing')).toBeInTheDocument()
    await expect(
      canvas.getByRole('combobox', { name: 'Filter by action' }),
    ).toBeInTheDocument()
  },
})

/** "Show changes" on a page event opens the publish with that variant's diff selected and lists its contributors. */
export const PublishDiff = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const cell = await canvas.findByText('About us · Autumn')
    const button = rowActionsButton(cell.closest('tr')!)
    await userEvent.click(button)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Show changes' }),
    )
    const dialog = await body.findByRole('dialog', { name: 'Publish changes' })
    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Publish summary' }),
    )
    await within(
      await body.findByRole('dialog', { name: 'Autumn campaign' }),
    ).findByText(/4 operations/u)
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(
        within(dialog).getByRole('combobox', { name: 'Document' }),
      ).toHaveTextContent('About us · Autumn'),
    )
    const contributors = within(dialog).getByRole('list', {
      name: 'Contributors',
    })
    await expect(
      within(contributors).getByLabelText('Grace Editor'),
    ).toBeInTheDocument()
    await expect(
      within(contributors).getByLabelText('Ada Admin'),
    ).toBeInTheDocument()
    await waitFor(
      () => {
        const host = dialog.querySelector('diffs-container')
        expect(host?.shadowRoot?.textContent ?? '').toContain(
          'Autumn is our busiest season.',
        )
      },
      { timeout: 10_000 },
    )
  },
})

/** A publish of tree edits only has nothing to diff: no document picker and a disabled layout switch. */
export const PublishWithoutDiffs = meta.story({
  beforeEach({ msw }) {
    msw.use(
      ...adminHandlers({
        publishDetail: () => ({
          ...SAMPLE_PUBLISH_DETAIL,
          contentDiffsList: [],
        }),
      }),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const cell = await canvas.findByText('Autumn campaign')
    await userEvent.click(rowActionsButton(cell.closest('tr')!))
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Show changes' }),
    )
    const dialog = await body.findByRole('dialog', { name: 'Publish changes' })
    await within(dialog).findByText('This publish carried no content changes.')
    await expect(
      within(dialog).queryByRole('combobox', { name: 'Document' }),
    ).not.toBeInTheDocument()
    await expect(
      within(dialog).getByRole('button', { name: 'Side by side' }),
    ).toBeDisabled()
  },
})

/** Column headers sort on the server: the request carries the field and direction. */
export const SortByAction = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Autumn campaign')
    const button = await canvas.findByRole('button', { name: /^Action$/u })
    await userEvent.click(button)
    await waitFor(() =>
      expect(button.closest('th')).toHaveAttribute('aria-sort', 'ascending'),
    )
  },
})
