import { CombinedGraphQLErrors } from '@apollo/client'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  TreeNodeSettingsDialog,
  type TreeNodeSettingsSubject,
} from './tree-node-settings-dialog.js'

const onSave = fn(async () => {})
const onClose = fn()

function subject(
  overrides: Partial<TreeNodeSettingsSubject>,
): TreeNodeSettingsSubject {
  return {
    nodeId: 'node-1',
    label: 'Team',
    name: 'Team',
    slug: 'team',
    icon: null,
    slugMode: 'required',
    slugPrefix: 'about/',
    ...overrides,
  }
}

const meta = preview.meta({
  title: 'Editor / Tree / TreeNodeSettingsDialog',
  component: TreeNodeSettingsDialog,
  parameters: { layout: 'centered' },
  args: { open: true, onSave, onClose, subject: subject({}) },
  beforeEach: () => {
    onSave.mockClear()
    onClose.mockClear()
  },
})

/** A nested page: the slug is required and follows its parent's path. */
export const Page = meta.story({
  play: async () => {
    const slug = await screen.findByLabelText('Slug')
    await userEvent.clear(slug)
    await userEvent.type(slug, 'people')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith('node-1', {
        name: 'Team',
        slug: 'people',
        icon: null,
      }),
    )
  },
})

/** A root page may clear its slug to become the homepage. */
export const Homepage = meta.story({
  args: {
    subject: subject({ name: 'Start', slug: 'start', slugMode: 'optional' }),
  },
  play: async () => {
    await userEvent.clear(await screen.findByLabelText('Slug'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith('node-1', {
        name: 'Start',
        slug: '',
        icon: null,
      }),
    )
  },
})

/** An empty slug while another page is the homepage marks the slug. */
export const HomepageTaken = meta.story({
  ...Homepage.input,
  play: async () => {
    onSave.mockRejectedValueOnce(
      new CombinedGraphQLErrors({
        errors: [{ message: 'Taken', extensions: { code: 'HOMEPAGE_TAKEN' } }],
      }),
    )
    const slug = await screen.findByLabelText('Slug')
    await userEvent.clear(slug)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(slug).toBeInvalid())
  },
})

/** Page-tree folders have no slug; name and icon only. */
export const Folder = meta.story({
  args: {
    subject: subject({ name: 'Marketing', slug: null, slugMode: 'none' }),
  },
  play: async () => {
    await screen.findByLabelText('Name')
    expect(screen.queryByLabelText('Slug')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: 'Icon' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Globe' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith('node-1', {
        name: 'Marketing',
        slug: null,
        icon: 'globe',
      }),
    )
  },
})
