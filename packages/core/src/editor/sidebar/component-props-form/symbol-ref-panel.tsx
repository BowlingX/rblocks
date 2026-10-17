'use client'

import { use, useCallback } from 'react'

import { useIntl } from 'react-intl'

import { SymbolTrashContext } from '#cms/symbol-tree'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { Button } from '#ui/button'
import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import { messages } from './symbol-ref-panel.lang.js'

interface SymbolRefPanelProps {
  symbolId: string | null
  name: string | null
}

/** The inspector for a placed symbol: its name and the way into the symbol itself. */
export function SymbolRefPanel({ symbolId, name }: SymbolRefPanelProps) {
  const intl = useIntl()
  const navigation = useDocumentNavigation()
  const isSymbolTrashed = use(SymbolTrashContext)
  const trashed = symbolId !== null && Boolean(isSymbolTrashed?.(symbolId))
  const openSymbol = useCallback(() => {
    if (symbolId) navigation?.pushSymbol(symbolId)
  }, [navigation, symbolId])
  return (
    <Panel.Root>
      <Panel.Header title={intl.formatMessage(messages.title)} />
      <Panel.Body gap="sm">
        {name ? <Text variant="body">{name}</Text> : null}
        {trashed ? (
          <Text variant="secondary" size="sm">
            {intl.formatMessage(messages.trashed)}
          </Text>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={openSymbol}
            disabled={!navigation || !symbolId}
          >
            {intl.formatMessage(messages.editSymbol)}
          </Button>
        )}
      </Panel.Body>
    </Panel.Root>
  )
}
