import { render, toPlainText } from 'react-email'
import { RawIntlProvider } from 'react-intl'

import type { EmailJob } from './registry.js'

import { createServerIntl } from '../lib/i18n/intl.js'
import { subjectFor } from './subjects.js'
import { ChangeEmailConfirmation } from './templates/change-email-confirmation.js'
import { InviteUser } from './templates/invite-user.js'
import { ResetPassword } from './templates/reset-password.js'
import { VerifyEmail } from './templates/verify-email.js'

function elementFor(job: EmailJob) {
  switch (job.template) {
    case 'changeEmailConfirmation':
      return <ChangeEmailConfirmation {...job.props} />
    case 'verifyEmail':
      return <VerifyEmail {...job.props} />
    case 'resetPassword':
      return <ResetPassword {...job.props} />
    case 'inviteUser':
      return <InviteUser {...job.props} />
  }
}

export async function renderEmail(
  job: EmailJob,
  options?: { locale?: string | null; timeZone?: string | null },
) {
  const intl = createServerIntl(options?.locale, options?.timeZone)
  const element = (
    <RawIntlProvider value={intl}>{elementFor(job)}</RawIntlProvider>
  )
  const html = await render(element)
  const text = toPlainText(html)
  return { html, text, subject: subjectFor(job, intl) }
}
