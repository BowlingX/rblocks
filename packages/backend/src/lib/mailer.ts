import { createTransport, type Transporter } from 'nodemailer'

import { config } from '../config.js'

let transporter: Transporter | undefined

export function getMailer() {
  transporter ??= createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE,
    auth: config.SMTP_USER
      ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD }
      : undefined,
  })
  return transporter
}
