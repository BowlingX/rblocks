import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { field } from '#schema/fields/index.js'

import { expectResolvedItems } from '../collection-query/collection-field-data.story-fixtures.js'
import { linkMarker } from '../link/helpers.js'
import {
  aboutId,
  documentFieldHandlers,
  pageMeta,
  pinnedVariantId,
  postMeta,
} from './document-query-data.story-fixtures.js'
import { documentQuery } from './document-query.js'
import { DocumentFieldsStory } from './document-query.story-fixtures.jsx'

let batches = 0

/** `documentQuery(types, options)`: a page of documents as a component prop. Blocks do not know the page they render in, so lists of nearby pages take an editor-picked parent. */
const meta = preview.meta({
  title: 'Fields/Documents/Query',
  parameters: { layout: 'padded' },
  beforeEach({ msw }) {
    batches = 0
    msw.use(...documentFieldHandlers(() => (batches += 1)))
  },
})

const atAbout = { parent: linkMarker(aboutId, 'about') }

const fixedProps = field.object({
  posts: documentQuery(
    { post: postMeta },
    {
      label: 'News',
      where: { kind: 'news' },
      orderBy: 'date',
      direction: 'desc',
    },
  ),
})

/** `where`, `orderBy` and `first` fix the query; the field starts collapsed and only says so. */
export const FixedQuery = meta.story({
  render: () => <DocumentFieldsStory props={fixedProps} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: 'News' }))
    expect(await canvas.findByText('Configured by schema')).toBeInTheDocument()
    await expectResolvedItems(canvasElement, 'posts', [
      'Funding: Funding',
      'Launch: Launch',
    ])
  },
})

const parentProps = field.object({
  pages: documentQuery(
    { page: pageMeta },
    { label: 'Subpages', editable: { parent: true, descendants: true } },
  ),
})

/** `editable.parent` lists the pages directly below the page editors pick. */
export const ParentPage = meta.story({
  render: () => (
    <DocumentFieldsStory props={parentProps} initial={{ pages: atAbout }} />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'pages', [
      'Team: Who we are',
      'History: Since 1999',
    ])
  },
})

/** With `editable.descendants`, "Include pages below" lists every page under the parent. */
export const IncludePagesBelow = meta.story({
  render: () => (
    <DocumentFieldsStory
      props={parentProps}
      initial={{ pages: { ...atAbout, descendants: true } }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'pages', [
      'Team: Who we are',
      'Berlin: Our office',
      'History: Since 1999',
    ])
  },
})

/** Without a picked parent, the list shows the top-level pages. */
export const TopLevelPages = meta.story({
  render: () => <DocumentFieldsStory props={parentProps} />,
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'pages', [
      'About: The company',
      'Blog: News and guides',
    ])
  },
})

const branchProps = field.object({
  documents: documentQuery(
    { page: pageMeta, post: postMeta },
    {
      label: 'Documents',
      editable: {
        types: { post: { where: ['kind'], orderBy: ['date', '$name'] } },
        direction: true,
      },
    },
  ),
})

/** Several types: editors pick one, and the filters and orders of that type follow. */
export const TypeBranches = meta.story({
  render: () => (
    <DocumentFieldsStory
      props={branchProps}
      initial={{
        documents: { type: 'post', where: { kind: 'guide' }, orderBy: 'date' },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectResolvedItems(canvasElement, 'documents', ['Setup: Setup'])
    expect(await canvas.findByText('Page type')).toBeInTheDocument()
    expect(canvas.getByText('Filters')).toBeInTheDocument()
  },
})

/** The editor reads drafts with the open page's variant pinned, so its own meta edits show in lists. */
export const PinnedVariant = meta.story({
  render: () => (
    <DocumentFieldsStory
      props={parentProps}
      initial={{ pages: atAbout }}
      pinned={pinnedVariantId}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'pages', [
      'Team: Meet us',
      'History: Since 1999',
    ])
  },
})

const severalProps = field.object({
  subpages: parentProps.shape.pages,
  posts: fixedProps.shape.posts,
})

/** The lists of one block resolve in one request. */
export const SeveralListsOneRequest = meta.story({
  render: () => (
    <DocumentFieldsStory props={severalProps} initial={{ subpages: atAbout }} />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'posts', [
      'Funding: Funding',
      'Launch: Launch',
    ])
    await expectResolvedItems(canvasElement, 'subpages', [
      'Team: Who we are',
      'History: Since 1999',
    ])
    expect(batches).toBe(1)
  },
})

const germanProps = field.object({
  documents: documentQuery(
    { page: pageMeta, post: postMeta },
    {
      label: 'Documents',
      editable: { parent: true, descendants: true },
    },
  ),
})

/** The generated controls follow the editor's language. */
export const GermanLabels = meta.story({
  globals: { locale: 'de' },
  render: () => (
    <DocumentFieldsStory
      props={germanProps}
      initial={{ documents: { type: 'page', ...atAbout } }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await Promise.all(
      ['Seitentyp', 'Übergeordnete Seite', 'Tiefere Ebenen einbeziehen'].map(
        async (label) => {
          await expect(await canvas.findByText(label)).toBeInTheDocument()
        },
      ),
    )
  },
})
