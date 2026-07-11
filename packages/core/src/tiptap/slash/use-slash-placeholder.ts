'use client'

import { useIntl } from 'react-intl'

import { messages } from './richtext-slash-menu.lang.js'
import {
  type SlashAvailabilityConfig,
  hasSlashCommands,
} from './slash-commands.js'

export function useSlashPlaceholder(
  config: SlashAvailabilityConfig,
): string | null {
  const intl = useIntl()
  return hasSlashCommands(config)
    ? intl.formatMessage(messages.placeholder)
    : null
}
