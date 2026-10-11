'use client'

import type { ComponentPropsWithRef, ReactElement } from 'react'

import { useRender } from '@base-ui/react/use-render'
import { Database } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { ResizablePane } from '#ui/layout/resizable-pane'
import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import styles from './collection-list.module.css'
import { messages } from './collections-view.lang.js'
import { useCollectionCount } from './use-collection-items.js'

type LinkElement = ReactElement<ComponentPropsWithRef<'a'>>

export interface CollectionListProps {
  collections: readonly CollectionSchema[]
  active: string | null
  /** The link to a collection, e.g. a router link. */
  renderLink: (collection: string) => LinkElement
}

function CollectionLink({
  collection,
  active,
  render,
}: {
  collection: CollectionSchema
  active: boolean
  render: LinkElement
}) {
  const intl = useIntl()
  const count = useCollectionCount(collection.name, null)
  return useRender({
    render,
    props: {
      className: styles['link'],
      'aria-current': active ? 'page' : undefined,
      children: (
        <>
          {collection.icon ?? <Database aria-hidden />}
          <Text
            render={<span />}
            size="sm"
            truncate
            className={styles['label']}
          >
            {collection.label ?? collection.name}
          </Text>
          {count === null ? null : (
            <Text render={<span />} variant="secondary" size="sm">
              {intl.formatNumber(count)}
            </Text>
          )}
        </>
      ),
    },
  })
}

/** The collections column of the CMS view: each collection with its item count, resizable. */
export function CollectionList({
  collections,
  active,
  renderLink,
}: CollectionListProps) {
  const intl = useIntl()
  const label = intl.formatMessage(messages.collections)
  return (
    <ResizablePane
      side="start"
      label={intl.formatMessage(messages.resizeCollections)}
      defaultWidth={240}
      minWidth={180}
      maxWidth={420}
      storageKey="blocks:cms:collections-width"
    >
      <Panel.Root
        render={<nav aria-label={label} />}
        className={styles['panel']}
      >
        <Panel.Header title={label} />
        <Panel.Body className={styles['body']}>
          <ul className={styles['list']}>
            {collections.map((collection) => (
              <li key={collection.name}>
                <CollectionLink
                  collection={collection}
                  active={collection.name === active}
                  render={renderLink(collection.name)}
                />
              </li>
            ))}
          </ul>
        </Panel.Body>
      </Panel.Root>
    </ResizablePane>
  )
}
