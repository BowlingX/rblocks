import type { PropsWithChildren } from 'react'

import { renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'

import { WorkspaceConfigProvider } from '#app/workspace-config.jsx'
import { createHarness } from '#cms/symbol-tree/__tests__/apollo-harness.jsx'
import { TREE_ROOT_OPTION_ID } from '#editor/tree-location'

import type { DocumentStartValue } from './document-start-context.js'

import { siteConfig } from './site.story-fixtures.js'
import { createStartSource, typeStartId } from './start-source.js'
import { useCreateForm } from './use-create-form.js'

const types = siteConfig.documentTypeRegistry!

const startsWith = (type: keyof typeof types): DocumentStartValue => ({
  source: createStartSource({
    types: { [type]: types[type]! },
    templates: null,
    getTemplateLabel: () => '',
    labels: { blank: 'Blank', templates: 'Templates' },
  }),
  getNodeLabel: ({ label }) => label,
  searchable: false,
  initial: typeStartId(type),
})

test('asks again what to start from once the choice is gone', () => {
  const { wrapper: Apollo } = createHarness()
  const { result, rerender } = renderHook(
    (starts: DocumentStartValue) =>
      useCreateForm('template', TREE_ROOT_OPTION_ID, starts),
    {
      initialProps: startsWith('landing'),
      wrapper: ({ children }: PropsWithChildren) => (
        <Apollo>
          <WorkspaceConfigProvider value={siteConfig}>
            {children}
          </WorkspaceConfigProvider>
        </Apollo>
      ),
    },
  )
  expect(result.current).toMatchObject({
    details: { start: 'type:landing' },
    start: { type: 'landing' },
  })

  rerender(startsWith('plain'))
  expect(result.current).toMatchObject({ details: { start: '' }, start: null })
})
