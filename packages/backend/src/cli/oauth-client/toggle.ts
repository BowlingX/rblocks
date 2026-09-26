import type { ToggleTarget } from '../lib/toggle-command.js'

export const clientToggle: ToggleTarget = {
  group: 'oauth-client',
  idFlag: 'client-id',
  entity: 'OAuth client',
  describe: (enabled) =>
    enabled
      ? 'Lets the client obtain tokens again.'
      : 'Refuses new tokens for the client and revokes the ones it holds. The client and its secret are kept.',
  load: async () => {
    const { setOauthClientDisabled } =
      await import('#lib/oauth-clients/set-disabled.js')
    return (pool, id, enabled) => setOauthClientDisabled(pool, id, !enabled)
  },
}
