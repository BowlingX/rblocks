import type { PresenceAwareness } from '@rblocks/core/internal/editor/presence/pointer-presence.js'

import { CLIENT_GROUP_FIELD } from '@rblocks/core/internal/sync/client-group.js'

/** Names the local client after `group` in `awareness`, again whenever its state is replaced, until the returned stop runs and clears the name. */
export function nameClientGroup(awareness: PresenceAwareness, group: string) {
  const name = () => {
    const local = awareness.getLocalState()
    if (local && local[CLIENT_GROUP_FIELD] !== group) {
      awareness.setLocalStateField(CLIENT_GROUP_FIELD, group)
    }
  }
  name()
  awareness.on('change', name)
  return () => {
    awareness.off('change', name)
    awareness.setLocalStateField(CLIENT_GROUP_FIELD, null)
  }
}
