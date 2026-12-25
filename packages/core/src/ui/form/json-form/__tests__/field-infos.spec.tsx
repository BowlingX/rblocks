import type { ReactNode } from 'react'

import type { RJSFSchema } from '@rjsf/utils'

import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

import type { FieldProps } from '#ui/form/field'

import type { FieldInfos } from '../index.js'

import { JsonForm } from '../json-form.js'
import { renderWithProviders } from './test-utils.js'

const rendered = vi.hoisted(() => vi.fn<(label: ReactNode) => void>())

vi.mock('#ui/form/field', async (importOriginal) => {
  const original = await importOriginal<typeof import('#ui/form/field')>()
  return {
    ...original,
    Field: (props: FieldProps) => {
      rendered(props.label)
      return <original.Field {...props} />
    },
  }
})

beforeEach(() => rendered.mockClear())

const SCHEMA: RJSFSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', title: 'Name' },
    slug: { type: 'string', title: 'Slug', minLength: 3 },
    choice: { type: 'string', title: 'Choice', enum: ['a', 'b'] },
  },
}
const UI_SCHEMA = { choice: { 'ui:widget': 'RadioWidget' } }
const FORM_DATA = { name: 'About', slug: 'about' }

function renderForm(initial: FieldInfos) {
  const form = (fieldInfos: FieldInfos) => (
    <JsonForm
      schema={SCHEMA}
      uiSchema={UI_SCHEMA}
      formData={FORM_DATA}
      fieldInfos={fieldInfos}
    />
  )
  const { rerender } = renderWithProviders(form(initial))
  return (next: FieldInfos) => rerender(form(next))
}

test('describes a field, also one that draws its own label', () => {
  renderForm({ slug: { message: '/about' }, choice: { message: 'Pick one' } })
  expect(
    screen.getByRole('textbox', { name: 'Slug' }),
  ).toHaveAccessibleDescription('/about')
  expect(screen.getByText('Pick one')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Notice' })).toHaveLength(2)
})

test('renders only the field whose info changed', () => {
  const update = renderForm({ slug: { message: '/about' } })
  rendered.mockClear()

  update({ slug: { message: '/about', status: 'success' } })
  expect(rendered.mock.calls).toEqual([['Slug']])

  update({ slug: { message: '/about', status: 'success' } })
  expect(rendered).toHaveBeenCalledOnce()
})

test('marks the field for an info that is an error', () => {
  const update = renderForm({ slug: { message: 'Taken', status: 'error' } })
  const slug = screen.getByRole('textbox', { name: 'Slug' })
  expect(slug).toBeInvalid()
  update({ slug: { message: '/about', status: 'success' } })
  expect(slug).toBeValid()
})

test('shows the error of the field in place of the info', async () => {
  renderForm({ slug: { message: '/about', status: 'success' } })
  const slug = screen.getByRole('textbox', { name: 'Slug' })
  await userEvent.type(slug, '{Backspace}{Backspace}{Backspace}')
  await userEvent.tab()
  expect(slug).toHaveAccessibleDescription(/fewer than 3 characters/u)
  expect(screen.queryByText('/about')).not.toBeInTheDocument()
})

test('describes a field by its error, also without an info', async () => {
  renderForm({})
  const slug = screen.getByRole('textbox', { name: 'Slug' })
  expect(slug).toHaveAccessibleDescription('')
  await userEvent.type(slug, '{Backspace}{Backspace}{Backspace}')
  await userEvent.tab()
  expect(slug).toHaveAccessibleDescription(/fewer than 3 characters/u)
})
