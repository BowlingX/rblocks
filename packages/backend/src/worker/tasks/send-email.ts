import type { Task } from 'graphile-worker'

import { config } from '../../config.js'
import { fetchRecipientI18n } from '../../emails/recipient.js'
import { renderEmail } from '../../emails/render.js'
import { getMailer } from '../../lib/mailer.js'

export const sendEmail: Task<'sendEmail'> = async (payload, helpers) => {
  const { locale, timeZone } = await fetchRecipientI18n(helpers, payload.userId)
  const { html, text, subject } = await renderEmail(payload, {
    locale,
    timeZone,
  })
  await getMailer().sendMail({
    from: config.EMAIL_FROM,
    to: payload.to,
    subject,
    html,
    text,
  })
  helpers.logger.info(`sendEmail: delivered ${payload.template}`)
}
