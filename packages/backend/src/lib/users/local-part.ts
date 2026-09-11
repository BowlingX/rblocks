/** Default display name: the part of the email before the @. */
export function localPart(email: string) {
  return email.split('@')[0] || email
}
