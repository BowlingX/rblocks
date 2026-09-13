import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { JsonForm } from '../json-form.js'
import { ExternalDataProvider } from '../theme/external-data-provider.js'
import { renderWithProviders, testSchemas } from './test-utils.js'

const NO_STALE_FIELDS: string[] = []
const noop = () => {}

function withExternalData(children: React.ReactNode) {
  return (
    <ExternalDataProvider
      externalData={undefined}
      onRefreshField={noop}
      staleFields={NO_STALE_FIELDS}
      hasExternalFields
      onRefreshNode={noop}
    >
      {children}
    </ExternalDataProvider>
  )
}

const REFRESH = { name: /refresh external data/iu } as const

describe('nested form boundary', () => {
  it('keeps the node refresh button out of a form nested in another form', async () => {
    renderWithProviders(
      withExternalData(
        <JsonForm schema={testSchemas.simpleString}>
          <JsonForm schema={testSchemas.simpleNumber} tagName="div" />
        </JsonForm>,
      ),
    )

    await waitFor(() => {
      expect(screen.getAllByRole('button', REFRESH)).toHaveLength(1)
    })
  })

  it('keeps it on a nested form that is given its own provider', async () => {
    renderWithProviders(
      withExternalData(
        <JsonForm schema={testSchemas.simpleString}>
          {withExternalData(
            <JsonForm schema={testSchemas.simpleNumber} tagName="div" />,
          )}
        </JsonForm>,
      ),
    )

    await waitFor(() => {
      expect(screen.getAllByRole('button', REFRESH)).toHaveLength(2)
    })
  })
})
