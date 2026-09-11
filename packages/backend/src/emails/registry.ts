export interface ChangeEmailConfirmationProps {
  userName: string
  newEmail: string
  url: string
}

export interface VerifyEmailProps {
  userName: string
  url: string
}

export interface ResetPasswordProps {
  userName: string
  url: string
}

export interface InviteUserProps {
  userName: string
  appName: string
  url: string
  /** `sso` when password sign-in is off and the link only leads to the sign-in screen. */
  mode: 'password' | 'sso'
  expiresInDays: number
}

export type EmailJob =
  | {
      template: 'changeEmailConfirmation'
      props: ChangeEmailConfirmationProps
    }
  | { template: 'verifyEmail'; props: VerifyEmailProps }
  | { template: 'resetPassword'; props: ResetPasswordProps }
  | { template: 'inviteUser'; props: InviteUserProps }

export type SendEmailPayload = EmailJob & { to: string; userId: string }
