import { memo, useMemo } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import type { OverlayRect } from '../store.js'

import { messages } from './selection-overlay.lang.js'
import styles from './selection-overlay.module.css'

interface SelectionOverlayProps {
  rect: OverlayRect
  color: string
  label?: string
  isDragging?: boolean
  showToolbar?: boolean
  onSelectParent?: () => void
  isDotted?: boolean
}

export const SelectionOverlay = memo(function SelectionOverlay({
  rect,
  color,
  label,
  isDragging,
  showToolbar = false,
  onSelectParent,
  isDotted = false,
}: SelectionOverlayProps) {
  const intl = useIntl()
  const rootStyle = useMemo(
    () => ({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      outline: isDotted ? `2px dotted ${color}` : `2px solid ${color}`,
      opacity: isDragging ? 0.5 : isDotted ? 0.6 : 1,
      zIndex: isDotted ? 1 : 2,
    }),
    [rect.top, rect.left, rect.width, rect.height, color, isDragging, isDotted],
  )
  const labelStyle = useMemo(() => ({ background: color }), [color])
  const toolbarStyle = useMemo(
    () => ({ opacity: isDragging ? 0 : 1 }),
    [isDragging],
  )

  return (
    <div
      className={styles['root']}
      style={rootStyle}
      data-canvas-overlay="true"
    >
      {label && (
        <span className={styles['label']} style={labelStyle}>
          {label}
        </span>
      )}

      {/* Toolbar - always render but hide visually during drag to keep DOM stable */}
      {showToolbar && (
        <div className={styles['toolbar']} style={toolbarStyle}>
          {onSelectParent && (
            <button
              type="button"
              onClick={onSelectParent}
              className={styles['toolbarButton']}
              style={labelStyle}
              title={intl.formatMessage(messages.selectParentNode)}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M6 9 L6 3 M3 6 L6 3 L9 6" />
              </svg>
              <FormattedMessage defaultMessage="Parent" />
            </button>
          )}

          <div
            draggable
            data-toolbar-drag-handle="true"
            className={styles['dragHandle']}
            style={labelStyle}
            title={intl.formatMessage(messages.dragNode)}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="currentColor"
              aria-hidden="true"
            >
              <circle cx="3" cy="3" r="1.5" />
              <circle cx="9" cy="3" r="1.5" />
              <circle cx="3" cy="6" r="1.5" />
              <circle cx="9" cy="6" r="1.5" />
              <circle cx="3" cy="9" r="1.5" />
              <circle cx="9" cy="9" r="1.5" />
            </svg>
            <FormattedMessage defaultMessage="Drag" />
          </div>
        </div>
      )}
    </div>
  )
})
