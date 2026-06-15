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

export type EmailJob =
  | {
      template: 'changeEmailConfirmation'
      props: ChangeEmailConfirmationProps
    }
  | { template: 'verifyEmail'; props: VerifyEmailProps }
  | { template: 'resetPassword'; props: ResetPasswordProps }

export type SendEmailPayload = EmailJob & { to: string; userId: string }
