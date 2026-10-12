'use client'

import { type ChangeEvent, useCallback, useMemo, useState } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { AuditEventAction, AuditTargetKind } from '#gql/graphql.js'
import type { AsyncSearchFn } from '#ui/form/combobox'

import { abortableContext } from '#cms/apollo/abortable-context.js'
import { AsyncCombobox } from '#ui/form/combobox'
import { Input } from '#ui/form/input'
import { Select } from '#ui/form/select'

import type {
  AuditActorPreset,
  AuditFilters as Filters,
} from './use-audit-events.js'

import { AdminActorOptionsQuery } from '../operations.js'
import { actionOptions, kindOptions } from './audit-event-format.js'
import { KindLabel } from './audit-kind-icon.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'

export interface AuditFiltersProps {
  filters: Filters
  onChange: (patch: Partial<Filters>) => void
  /** Names the preset actor before any search has run. */
  preset?: AuditActorPreset | null
}

const ACTOR_OPTION_LIMIT = 10

function useActorSearch(preset: AuditActorPreset | null | undefined) {
  const client = useApolloClient()
  const intl = useIntl()
  const [labels] = useState(
    () =>
      new Map<string, string>(
        preset ? [[preset.actorUserId, preset.actorLabel]] : [],
      ),
  )
  const search = useCallback<AsyncSearchFn<string>>(
    async (query, signal) => {
      const { data } = await client.query({
        query: AdminActorOptionsQuery,
        variables: { query: query || null, first: ACTOR_OPTION_LIMIT },
        context: abortableContext(signal),
      })
      const nodes = data?.searchActors?.nodes ?? []
      return nodes.flatMap((node) => {
        if (!node?.rowId) return []
        const label = node.name || node.rowId
        labels.set(node.rowId, label)
        return [
          {
            value: node.rowId,
            label,
            ...(node.kind === 'machine'
              ? { description: intl.formatMessage(messages.actorMachine) }
              : {}),
          },
        ]
      })
    },
    [client, intl, labels],
  )
  const resolve = useCallback(
    (values: string[]) =>
      Promise.resolve(
        values.map((value) => ({
          value,
          label: labels.get(value) ?? value,
        })),
      ),
    [labels],
  )
  return { search, resolve }
}

function useFilterHandlers(onChange: AuditFiltersProps['onChange']) {
  return useMemo(
    () => ({
      kind: (targetKind: AuditTargetKind | null) => onChange({ targetKind }),
      clearKind: () => onChange({ targetKind: null }),
      action: (action: AuditEventAction | null) => onChange({ action }),
      clearAction: () => onChange({ action: null }),
      actor: (actorUserId: string | null) => onChange({ actorUserId }),
      clearActor: () => onChange({ actorUserId: null }),
      from: (event: ChangeEvent<HTMLInputElement>) =>
        onChange({ from: event.target.value || null }),
      clearFrom: () => onChange({ from: null }),
      to: (event: ChangeEvent<HTMLInputElement>) =>
        onChange({ to: event.target.value || null }),
      clearTo: () => onChange({ to: null }),
    }),
    [onChange],
  )
}

export function AuditFilters({ filters, onChange, preset }: AuditFiltersProps) {
  const intl = useIntl()
  const kinds = useMemo(
    () =>
      kindOptions(intl).map((option) => ({
        value: option.value,
        label: <KindLabel kind={option.value} />,
      })),
    [intl],
  )
  const actions = useMemo(
    () => actionOptions(intl, filters.targetKind),
    [intl, filters.targetKind],
  )
  const actor = useActorSearch(preset)
  const handle = useFilterHandlers(onChange)
  const labels = useMemo(
    () => ({
      kind: { 'aria-label': intl.formatMessage(messages.filterKind) },
      action: { 'aria-label': intl.formatMessage(messages.filterAction) },
      actor: { 'aria-label': intl.formatMessage(messages.filterActor) },
    }),
    [intl],
  )
  return (
    <div className={styles['row']}>
      <Select
        options={kinds}
        value={filters.targetKind}
        onValueChange={handle.kind}
        placeholder={intl.formatMessage(messages.allKinds)}
        triggerProps={labels.kind}
        triggerWrapperClassName={styles['filter']}
        clearable
        onClear={handle.clearKind}
      />
      <Select
        options={actions}
        value={filters.action}
        onValueChange={handle.action}
        placeholder={intl.formatMessage(messages.allActions)}
        triggerProps={labels.action}
        triggerWrapperClassName={styles['filter']}
        clearable
        onClear={handle.clearAction}
      />
      <AsyncCombobox<string>
        search={actor.search}
        resolve={actor.resolve}
        value={filters.actorUserId}
        onValueChange={handle.actor}
        placeholder={intl.formatMessage(messages.anyActor)}
        className={styles['filter']}
        inputProps={labels.actor}
        clearable
        onClear={handle.clearActor}
      />
      <Input
        type="date"
        aria-label={intl.formatMessage(messages.filterFrom)}
        value={filters.from ?? ''}
        onChange={handle.from}
        wrapperClassName={styles['date']}
        clearable
        onClear={handle.clearFrom}
      />
      <Input
        type="date"
        aria-label={intl.formatMessage(messages.filterTo)}
        value={filters.to ?? ''}
        onChange={handle.to}
        wrapperClassName={styles['date']}
        clearable
        onClear={handle.clearTo}
      />
    </div>
  )
}
