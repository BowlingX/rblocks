export const DEFAULT_SCOPES = ['openid', 'email', 'profile']

export interface ProviderTemplate {
  id: string
  label: string
  providerId: string
  /** Issuer URL; `{placeholders}` mark the parts the admin has to fill in. */
  issuer: string
  scopes: readonly string[]
}

export const PROVIDER_TEMPLATES: readonly ProviderTemplate[] = [
  {
    id: 'google',
    label: 'Google',
    providerId: 'google',
    issuer: 'https://accounts.google.com',
    scopes: DEFAULT_SCOPES,
  },
  {
    id: 'microsoft',
    label: 'Microsoft Entra ID',
    providerId: 'microsoft',
    issuer: 'https://login.microsoftonline.com/{tenant-id}/v2.0',
    scopes: DEFAULT_SCOPES,
  },
  {
    id: 'okta',
    label: 'Okta',
    providerId: 'okta',
    issuer: 'https://{your-domain}.okta.com',
    scopes: DEFAULT_SCOPES,
  },
  {
    id: 'auth0',
    label: 'Auth0',
    providerId: 'auth0',
    issuer: 'https://{tenant}.{region}.auth0.com/',
    scopes: DEFAULT_SCOPES,
  },
  {
    id: 'keycloak',
    label: 'Keycloak',
    providerId: 'keycloak',
    issuer: 'https://{host}/realms/{realm}',
    scopes: DEFAULT_SCOPES,
  },
]
