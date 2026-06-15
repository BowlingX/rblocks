import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchRecipientI18n } from '#emails/recipient.js'
import { getMailer } from '#lib/mailer.js'
import { sendEmail } from '#worker/tasks/send-email.js'

import { buildPoolHelpers } from '../helpers/worker-helpers.js'

vi.mock('#lib/mailer.js', () => ({
  getMailer: vi.fn(),
}))

const sendMail = vi.fn()

describe('sendEmail task', () => {
  beforeEach(() => {
    sendMail.mockReset()
    vi.mocked(getMailer).mockReturnValue({
      sendMail,
    } as unknown as ReturnType<typeof getMailer>)
  })

  it('renders the template and delivers it via the mailer', async () => {
    const helpers = buildPoolHelpers(getDbPool())
    await sendEmail(
      {
        template: 'verifyEmail',
        props: { userName: 'Ada', url: 'https://example.com/verify?token=t' },
        to: 'ada@example.com',
        userId: 'missing-user-id',
      },
      helpers,
    )

    expect(sendMail).toHaveBeenCalledTimes(1)
    const message = sendMail.mock.calls[0]?.[0]
    expect(message).toMatchObject({
      to: 'ada@example.com',
      subject: 'Verify your email address',
    })
    expect(message.from).toContain('@')
    expect(message.html).toContain('https://example.com/verify?token=t')
    expect(message.text).toContain('https://example.com/verify?token=t')
  })
})

describe('fetchRecipientI18n', () => {
  it('reads locale and timezone from the user row', async () => {
    const pool = getDbPool()
    const userId = `i18n-test-${Date.now()}`
    await pool.query(
      `insert into app_auth."user" ("id", "name", "email", "emailVerified", "locale", "timezone")
       values ($1, 'Ada', $2, true, 'de', 'Europe/Berlin')`,
      [userId, `${userId}@example.com`],
    )

    const helpers = buildPoolHelpers(pool)
    const result = await fetchRecipientI18n(helpers, userId)
    expect(result).toEqual({ locale: 'de', timeZone: 'Europe/Berlin' })
  })

  it('returns nulls when the user is missing', async () => {
    const helpers = buildPoolHelpers(getDbPool())
    const result = await fetchRecipientI18n(helpers, 'does-not-exist')
    expect(result).toEqual({ locale: null, timeZone: null })
  })
})
