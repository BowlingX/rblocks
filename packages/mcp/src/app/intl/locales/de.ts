import type { LoadMessages } from '@rblocks/core/app/intl'

import catalog from '../messages/de.json' with { type: 'json' }

export const messages = catalog as unknown as Awaited<ReturnType<LoadMessages>>
