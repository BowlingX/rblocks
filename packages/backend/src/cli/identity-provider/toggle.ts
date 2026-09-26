import type { ToggleTarget } from '../lib/toggle-command.js'

export const providerToggle: ToggleTarget = {
  group: 'identity-provider',
  idFlag: 'provider-id',
  entity: 'identity provider',
  describe: (enabled) =>
    enabled
      ? 'Offers the provider on the sign-in screen again.'
      : 'Hides the provider from the sign-in screen and refuses sign-in through it. Accounts linked to it are kept.\nRefused while password sign-in is off and this is the last provider an admin could sign in with.',
  load: async () => {
    const { setIdentityProviderEnabled } =
      await import('#lib/sso/identity-providers.js')
    return setIdentityProviderEnabled
  },
}
