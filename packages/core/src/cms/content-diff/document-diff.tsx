'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { DiffView } from '#ui/diff-view'
import { framelessPanels } from '#ui/panel'
import { Text } from '#ui/text'

import { messages } from './content-diff.lang.js'
import styles from './content-diff.module.css'

export type DiffLayout = 'split' | 'unified'

export interface ContentDiffInput {
  before?: unknown
  after?: unknown
  beforeMetadata?: unknown
  afterMetadata?: unknown
}

function stringify(value: unknown) {
  return value == null ? '' : JSON.stringify(value, null, 2)
}

/** Content and metadata of one document version against another, as collapsible JSON diffs. */
export function DocumentDiff({
  diff,
  layout,
}: {
  diff: ContentDiffInput
  layout: DiffLayout
}) {
  const intl = useIntl()
  const sections = useMemo(
    () => [
      {
        key: 'content',
        title: messages.content,
        before: stringify(diff.before),
        after: stringify(diff.after),
      },
      {
        key: 'metadata',
        title: messages.metadata,
        before: stringify(diff.beforeMetadata),
        after: stringify(diff.afterMetadata),
      },
    ],
    [diff],
  )
  return (
    <div className={framelessPanels}>
      {sections.map((section) => (
        <Collapsible
          key={section.key}
          title={intl.formatMessage(section.title)}
          contentClassName={styles['panelBody']}
        >
          {section.before === section.after ? (
            <Text variant="secondary" size="sm" className={styles['unchanged']}>
              {intl.formatMessage(messages.unchanged)}
            </Text>
          ) : (
            <DiffView
              before={section.before}
              after={section.after}
              name={`${section.key}.json`}
              layout={layout}
            />
          )}
        </Collapsible>
      ))}
    </div>
  )
}
