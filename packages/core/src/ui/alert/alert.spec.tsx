import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithTheme } from '../__tests__/render-with-theme.js'
import { Alert } from './alert.js'

describe('Alert', () => {
  it('renders the message with a status role by default', () => {
    renderWithTheme(<Alert>Saved successfully</Alert>)
    expect(screen.getByRole('status')).toHaveTextContent('Saved successfully')
  })

  it('uses an assertive alert role for destructive variants', () => {
    renderWithTheme(<Alert variant="destructive">Something failed</Alert>)
    expect(screen.getByRole('alert')).toHaveTextContent('Something failed')
  })

  it('renders an optional title', () => {
    renderWithTheme(
      <Alert variant="success" title="Email sent">
        Check your inbox.
      </Alert>,
    )
    expect(screen.getByText('Email sent')).toBeInTheDocument()
    expect(screen.getByText('Check your inbox.')).toBeInTheDocument()
  })
})
