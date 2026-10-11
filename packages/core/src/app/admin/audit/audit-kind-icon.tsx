'use client'

import {
  AppWindow,
  Component,
  Database,
  FileText,
  Image,
  KeyRound,
  LayoutTemplate,
  Layers,
  LogIn,
  Rocket,
  type LucideIcon,
  User,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AuditTargetKind } from '#gql/graphql.js'

import { kindMessages } from './audit-event-format.js'
import styles from './audit.module.css'

const KIND_ICONS: Record<AuditTargetKind, LucideIcon> = {
  page: FileText,
  symbol: Component,
  collection_item: Database,
  variant: Layers,
  template: LayoutTemplate,
  asset: Image,
  publish: Rocket,
  user: User,
  oauth_client: AppWindow,
  identity_provider: KeyRound,
  auth_settings: LogIn,
}

/** Icon and name of an audit target kind, for badges and select options. */
export function KindLabel({ kind }: { kind: AuditTargetKind }) {
  const intl = useIntl()
  const Icon = KIND_ICONS[kind]
  return (
    <>
      <Icon className={styles['kindIcon']} aria-hidden />
      {intl.formatMessage(kindMessages[kind])}
    </>
  )
}
