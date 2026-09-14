export const DEFAULT_SCOPES = ['openid', 'email', 'profile']

export interface ProviderTemplate {
  label: string
  providerId: string
  /** Issuer URL; `{placeholders}` mark the parts the admin has to fill in. */
  issuer: string
}

export const PROVIDER_TEMPLATES: readonly ProviderTemplate[] = [
  {
    label: 'Google',
    providerId: 'google',
    issuer: 'https://accounts.google.com',
  },
  {
    label: 'Microsoft Entra ID',
    providerId: 'microsoft',
    issuer: 'https://login.microsoftonline.com/{tenant-id}/v2.0',
  },
  {
    label: 'Okta',
    providerId: 'okta',
    issuer: 'https://{your-domain}.okta.com',
  },
  {
    label: 'Auth0',
    providerId: 'auth0',
    issuer: 'https://{tenant}.{region}.auth0.com/',
  },
  {
    label: 'Keycloak',
    providerId: 'keycloak',
    issuer: 'https://{host}/realms/{realm}',
  },
]
