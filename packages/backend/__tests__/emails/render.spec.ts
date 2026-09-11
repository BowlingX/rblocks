import { describe, expect, it } from 'vitest'

import { renderEmail } from '#emails/render.jsx'

describe('renderEmail', () => {
  it('renders the change email confirmation', async () => {
    const { html, text, subject } = await renderEmail({
      template: 'changeEmailConfirmation',
      props: {
        userName: 'Ada',
        newEmail: 'ada@example.com',
        url: 'https://example.com/approve?token=abc',
      },
    })
    expect(subject).toBe('Confirm your email change to ada@example.com')
    expect(html).toContain('ada@example.com')
    expect(html).toContain('https://example.com/approve?token=abc')
    expect(text).toContain('https://example.com/approve?token=abc')
  })

  it('renders the verify email', async () => {
    const { html, text, subject } = await renderEmail({
      template: 'verifyEmail',
      props: {
        userName: 'Ada',
        url: 'https://example.com/verify?token=abc',
      },
    })
    expect(subject).toBe('Verify your email address')
    expect(html).toContain('Verify your email address')
    expect(html).toContain('https://example.com/verify?token=abc')
    expect(text).toContain('https://example.com/verify?token=abc')
  })

  it('renders the reset password email', async () => {
    const { html, text, subject } = await renderEmail({
      template: 'resetPassword',
      props: {
        userName: 'Ada',
        url: 'https://example.com/reset?token=abc',
      },
    })
    expect(subject).toBe('Reset your password')
    expect(html).toContain('Reset your password')
    expect(html).toContain('https://example.com/reset?token=abc')
    expect(text).toContain('https://example.com/reset?token=abc')
  })

  it('renders the invitation in both modes', async () => {
    const password = await renderEmail({
      template: 'inviteUser',
      props: {
        userName: 'Ada',
        appName: 'Blocks',
        url: 'https://example.com/invite?token=abc',
        mode: 'password',
        expiresInDays: 7,
      },
    })
    expect(password.subject).toBe('You have been invited to Blocks')
    expect(password.html).toContain('choose a password')
    expect(password.html).toContain('7 days')
    expect(password.text).toContain('https://example.com/invite?token=abc')

    const sso = await renderEmail({
      template: 'inviteUser',
      props: {
        userName: 'Ada',
        appName: 'Blocks',
        url: 'https://example.com/',
        mode: 'sso',
        expiresInDays: 7,
      },
    })
    expect(sso.html).toContain('organisation account')
  })

  it('renders with a recipient locale and timezone', async () => {
    const { html, subject } = await renderEmail(
      {
        template: 'verifyEmail',
        props: {
          userName: 'Ada',
          url: 'https://example.com/verify?token=abc',
        },
      },
      { locale: 'de-AT', timeZone: 'Europe/Vienna' },
    )
    expect(subject).toBeTruthy()
    expect(html).toContain('https://example.com/verify?token=abc')
  })

  it('falls back to defaults for unsupported locale values', async () => {
    const { subject } = await renderEmail(
      {
        template: 'verifyEmail',
        props: {
          userName: 'Ada',
          url: 'https://example.com/verify?token=abc',
        },
      },
      { locale: 'xx-INVALID', timeZone: 'Not/AZone' },
    )
    expect(subject).toBe('Verify your email address')
  })
})
