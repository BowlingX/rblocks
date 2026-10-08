'use client'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { skeletonBar } from '#ui/shared/skeleton.js'

import profile from './profile/profile-section.module.css'
import { messages } from './settings-dialog.lang.js'
import layout from './settings-layout.module.css'
import styles from './settings-skeleton.module.css'

const bars = (widths: Record<string, string>) =>
  Object.entries(widths).map(([id, width]) => ({ id, style: { width } }))

const TABS = bars({
  account: '4rem',
  security: '4.25rem',
  preferences: '5.5rem',
  sessions: '4.25rem',
  appearance: '5.75rem',
})
const HINT = { width: '14rem' }
const GROUPS = [
  {
    id: 'profile',
    title: { width: '3rem' },
    fields: bars({ name: '6rem' }),
    picture: true,
  },
  {
    id: 'email',
    title: { width: '6rem' },
    fields: bars({ current: '9rem', next: '8.5rem' }),
  },
  {
    id: 'password',
    title: { width: '7rem' },
    fields: bars({ current: '7.5rem', next: '7rem' }),
  },
]

function Picture() {
  return (
    <div className={profile['picker']}>
      <span className={skeletonBar({ className: styles['avatar'] })} />
      <div className={profile['pickerBody']}>
        <span className={skeletonBar({ className: styles['button'] })} />
        <span className={skeletonBar({ shape: 'line' })} style={HINT} />
      </div>
    </div>
  )
}

/** Settings dialog placeholder while it loads. */
export function SettingsSkeleton() {
  const intl = useIntl()
  return (
    <output
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={styles['root']}
    >
      <div className={styles['rail']}>
        {TABS.map((tab) => (
          <div key={tab.id} className={styles['tab']}>
            <span className={skeletonBar()} style={tab.style} />
          </div>
        ))}
      </div>
      <div
        className={cx(
          layout['tabContent'],
          layout['sections'],
          styles['content'],
        )}
      >
        {GROUPS.map((group) => (
          <div key={group.id} className={layout['subsection']}>
            <span
              className={skeletonBar({ shape: 'line' })}
              style={group.title}
            />
            {group.picture ? <Picture /> : null}
            {group.fields.map((field) => (
              <div key={field.id} className={styles['field']}>
                <span
                  className={skeletonBar({ shape: 'line' })}
                  style={field.style}
                />
                <span className={skeletonBar({ shape: 'control' })} />
              </div>
            ))}
            <span
              className={skeletonBar({
                className: cx(styles['button'], styles['action']),
              })}
            />
          </div>
        ))}
      </div>
    </output>
  )
}
