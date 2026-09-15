import type { EmailJob } from '../emails/registry.js'

import {
  EMAIL_CHANGE_COMPLETED,
  EMAIL_CHANGE_CONFIRMED,
  PASSWORD_RESET,
  withAuthAction,
} from '../emails/auth-action.js'
import { enqueueSendEmail } from '../emails/enqueue.js'

interface AuthEmailUser {
  id: string
  email: string
  name: string
}

interface AuthEmailArgs {
  user: AuthEmailUser
  url: string
}

function enqueueAuthEmail(user: AuthEmailUser, job: EmailJob) {
  return enqueueSendEmail({ ...job, to: user.email, userId: user.id })
}

export function sendResetPassword({ user, url }: AuthEmailArgs) {
  return enqueueAuthEmail(user, {
    template: 'resetPassword',
    props: { userName: user.name, url: withAuthAction(url, PASSWORD_RESET) },
  })
}

export function sendVerificationEmail({ user, url }: AuthEmailArgs) {
  return enqueueAuthEmail(user, {
    template: 'verifyEmail',
    props: {
      userName: user.name,
      url: withAuthAction(url, EMAIL_CHANGE_COMPLETED),
    },
  })
}

export function sendChangeEmailConfirmation({
  user,
  newEmail,
  url,
}: AuthEmailArgs & { newEmail: string }) {
  return enqueueAuthEmail(user, {
    template: 'changeEmailConfirmation',
    props: {
      userName: user.name,
      newEmail,
      url: withAuthAction(url, EMAIL_CHANGE_CONFIRMED),
    },
  })
}
