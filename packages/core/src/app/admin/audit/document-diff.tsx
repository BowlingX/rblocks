'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { DiffView } from '#ui/diff-view'
import { framelessPanels } from '#ui/panel'
import { Text } from '#ui/text'

import type { ContentDiff, DiffLayout } from './publish-detail-types.js'

import { messages } from './audit.lang.js'
import styles from './audit.module.css'

function stringify(value: unknown) {
  return value == null ? '' : JSON.stringify(value, null, 2)
}

export function DocumentDiff({
  diff,
  layout,
}: {
  diff: ContentDiff
  layout: DiffLayout
}) {
  const intl = useIntl()
  const sections = useMemo(
    () => [
      {
        key: 'content',
        title: messages.detailContent,
        before: stringify(diff.before),
        after: stringify(diff.after),
      },
      {
        key: 'metadata',
        title: messages.detailMetadata,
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
              {intl.formatMessage(messages.detailUnchanged)}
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
