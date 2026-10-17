'use client'

import { useMemo } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { DiffView } from '#ui/diff-view'
import { framelessPanels } from '#ui/panel'
import { Text } from '#ui/text'

import { messages } from './content-diff.lang.js'
import styles from './content-diff.module.css'

export type DiffLayout = 'split' | 'unified'

/** A published version's content and metadata; null before the first version or once it is gone. */
interface DocumentVersion {
  content?: unknown
  metadata?: unknown
}

function stringify(value: unknown) {
  return value == null ? '' : JSON.stringify(value, null, 2)
}

interface DiffSection {
  key: string
  title: MessageDescriptor
  before: unknown
  after: unknown
}

function JsonDiffSections({
  sections,
  layout,
}: {
  sections: readonly DiffSection[]
  layout: DiffLayout
}) {
  const intl = useIntl()
  const texts = useMemo(
    () =>
      sections.map((section) => ({
        ...section,
        before: stringify(section.before),
        after: stringify(section.after),
      })),
    [sections],
  )
  return (
    <div className={framelessPanels}>
      {texts.map((section) => (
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

/** Content and metadata of one document version against another, as collapsible JSON diffs. */
export function DocumentDiff({
  before,
  after,
  layout,
}: {
  before: DocumentVersion | null | undefined
  after: DocumentVersion | null | undefined
  layout: DiffLayout
}) {
  const sections = useMemo(
    () => [
      {
        key: 'content',
        title: messages.content,
        before: before?.content,
        after: after?.content,
      },
      {
        key: 'metadata',
        title: messages.metadata,
        before: before?.metadata,
        after: after?.metadata,
      },
    ],
    [before, after],
  )
  return <JsonDiffSections sections={sections} layout={layout} />
}

/** The data of one collection item version against another, as a collapsible JSON diff. */
export function ItemDiff({
  before,
  after,
  layout,
}: {
  before: unknown
  after: unknown
  layout: DiffLayout
}) {
  const sections = useMemo(
    () => [{ key: 'fields', title: messages.fields, before, after }],
    [before, after],
  )
  return <JsonDiffSections sections={sections} layout={layout} />
}
