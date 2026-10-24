'use client'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { DataGrid } from '#ui/data-grid'
import { ResizablePane } from '#ui/layout/resizable-pane'
import { ListToolbar } from '#ui/list-toolbar'
import { Panel } from '#ui/panel'
import { skeletonBar } from '#ui/shared/skeleton.js'

import {
  COLLECTION_LIST_PANE,
  COLLECTION_ROW_SIZE,
} from './collection-layout.js'
import listStyles from './collection-list.module.css'
import styles from './collections-skeleton.module.css'
import { messages } from './collections-view.lang.js'
import viewStyles from './collections-view.module.css'

const COLUMNS = ['minmax(0, 1fr)', '7rem', '7rem']
const TITLE_STYLE = { width: '5.5rem' }
const ACTION_STYLE = { width: '5.5rem' }
const LABEL_STYLES = ['55%', '70%', '45%', '62%'].map((width) => ({ width }))

export interface CollectionsSkeletonProps {
  /** Number of collections the list shows once loaded. */
  collections: number
}

function ItemsSkeleton() {
  return (
    <div className={viewStyles['items']}>
      <ListToolbar
        search={
          <span
            className={skeletonBar({
              shape: 'control',
              className: styles['block'],
            })}
          />
        }
        actions={
          <span
            className={skeletonBar({ shape: 'control' })}
            style={ACTION_STYLE}
          />
        }
      />
      <DataGrid.Skeleton
        selectable
        columns={COLUMNS}
        rowHeight={COLLECTION_ROW_SIZE}
        rows={8}
        footer
      />
    </div>
  )
}

/** Placeholder for the CMS view while its code loads: the collections column, the toolbar and the item grid. */
export function CollectionsSkeleton({ collections }: CollectionsSkeletonProps) {
  const intl = useIntl()
  return (
    <output
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={cx(viewStyles['view'], styles['root'])}
    >
      <ResizablePane
        {...COLLECTION_LIST_PANE}
        label={intl.formatMessage(messages.resizeCollections)}
      >
        <Panel.Root className={listStyles['panel']}>
          <Panel.Header
            title={
              <span
                className={skeletonBar({ className: styles['block'] })}
                style={TITLE_STYLE}
              />
            }
          />
          <Panel.Body className={listStyles['body']}>
            <ul className={listStyles['list']}>
              {Array.from({ length: collections }, (_, index) => (
                <li key={index} className={listStyles['link']}>
                  <span
                    className={skeletonBar({ className: styles['icon'] })}
                  />
                  <span
                    className={skeletonBar()}
                    style={LABEL_STYLES[index % LABEL_STYLES.length]}
                  />
                </li>
              ))}
            </ul>
          </Panel.Body>
        </Panel.Root>
      </ResizablePane>
      <ItemsSkeleton />
    </output>
  )
}
