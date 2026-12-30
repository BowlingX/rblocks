'use client'

import {
  memo,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useMemo,
} from 'react'

import { cva } from 'cva'
import { isEqual } from 'es-toolkit'
import { Ellipsis, GripHorizontal, GripVertical, Plus } from 'lucide-react'
import {
  FormattedMessage,
  type IntlShape,
  type MessageDescriptor,
  useIntl,
} from 'react-intl'

import { WithTooltip } from '#ui/tooltip'
import { keepFocus } from '#utils/keep-focus.js'

import type { ContentControl, ContentTarget } from './place-controls.js'

import { hints, messages } from './content-controls.lang.js'
import styles from './content-controls.module.css'
import { boxStyle } from './content-marks.js'

const button = cva({
  base: styles['control'],
  variants: {
    kind: {
      lines: styles['face'],
      grow: styles['face'],
      border: styles['border'],
      knob: styles['knob'],
      cells: styles['face'],
      insert: styles['face'],
    },
    isTinted: { true: styles['isTinted'] },
    isTouch: { true: styles['isTouch'] },
  },
})

const GROWTH = {
  rows: messages.addRow,
  columns: messages.addColumn,
  both: messages.addBoth,
}

function labelOf(target: ContentTarget, intl: IntlShape) {
  switch (target.type) {
    case 'lines': {
      const { axis, from } = target.range
      return axis === 'row'
        ? intl.formatMessage(messages.rowOptions, { row: from + 1 })
        : intl.formatMessage(messages.columnOptions, { column: from + 1 })
    }
    case 'grow':
      return intl.formatMessage(GROWTH[target.growth])
    case 'border':
      return intl.formatMessage(messages.columnWidth, {
        column: target.column + 1,
      })
    case 'knob':
      return intl.formatMessage(
        target.end ? messages.moveEnd : messages.moveStart,
      )
    case 'insert':
      return intl.formatMessage(messages.addBlock)
    default:
      return intl.formatMessage(messages.cellOptions)
  }
}

function glyphOf(target: ContentTarget) {
  switch (target.type) {
    case 'lines':
      return target.range.axis === 'row' ? <GripVertical /> : <GripHorizontal />
    case 'cells':
      return <Ellipsis />
    case 'grow':
    case 'insert':
      return <Plus />
    default:
      return null
  }
}

function popupOf({ type }: ContentTarget) {
  if (type === 'insert') return 'dialog'
  return type === 'lines' || type === 'cells' ? 'menu' : undefined
}

const GROWTH_HINTS = {
  rows: [hints.rowsClick, hints.rowsDrag],
  columns: [hints.columnsClick, hints.columnsDrag],
  both: [hints.bothClick, hints.bothDrag],
} as const satisfies Record<string, readonly MessageDescriptor[]>

function hintsOf(target: ContentTarget): readonly MessageDescriptor[] | null {
  switch (target.type) {
    case 'lines':
      return [hints.linesClick, hints.linesDrag]
    case 'grow':
      return GROWTH_HINTS[target.growth]
    case 'border':
      return [hints.borderDrag, hints.borderClick]
    case 'insert':
      return [hints.insertClick]
    default:
      return null
  }
}

/** Off the table where the control stands beside it. */
function hintSide(target: ContentTarget, isRightToLeft: boolean) {
  if (target.type !== 'grow') return 'top'
  if (target.growth !== 'columns') return 'bottom'
  return isRightToLeft ? 'left' : 'right'
}

function hintContent(target: ContentTarget, label: string): ReactNode {
  const lines = hintsOf(target)
  if (!lines) return label
  return (
    <span className={styles['hint']}>
      {lines.map((line) => (
        <span key={line.id}>
          <FormattedMessage {...line} />
        </span>
      ))}
    </span>
  )
}

interface ControlHandlers {
  onPointerDown: (
    control: ContentControl,
    event: PointerEvent<HTMLElement>,
  ) => void
  onPointerMove: (event: PointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onClick: (control: ContentControl, event: MouseEvent<HTMLElement>) => void
}

interface ControlButtonProps {
  control: ContentControl
  isTinted: boolean
  isPressed: boolean
  isTouch: boolean
  /** Of the text the control belongs to, whatever the app's direction. */
  isRightToLeft: boolean
  handlers: ControlHandlers
}

/** A handle, bar or button on the edited content, with what a click and a drag do as its tooltip. Measuring makes equal controls anew. */
export const ControlButton = memo(function ControlButton({
  control,
  isTinted,
  isPressed,
  isTouch,
  isRightToLeft,
  handlers,
}: ControlButtonProps) {
  const { target, rect } = control
  const intl = useIntl()
  const label = labelOf(target, intl)
  const { onPointerDown, onClick } = handlers
  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => onPointerDown(control, event),
    [control, onPointerDown],
  )
  const handleClick = useCallback(
    (event: MouseEvent<HTMLElement>) => onClick(control, event),
    [control, onClick],
  )
  const style = useMemo(() => boxStyle(rect), [rect])
  const hint = useMemo(() => hintContent(target, label), [target, label])
  const side = hintSide(target, isRightToLeft)
  const positionerProps = useMemo(() => ({ side }) as const, [side])
  return (
    <WithTooltip
      label={hint}
      positionerProps={positionerProps}
      render={
        <button
          type="button"
          aria-label={label}
          aria-haspopup={popupOf(target)}
          className={button({ kind: target.type, isTinted, isTouch })}
          data-pressed={isPressed || undefined}
          style={style}
          onMouseDown={keepFocus}
          onPointerDown={handlePointerDown}
          onPointerMove={handlers.onPointerMove}
          onPointerUp={handlers.onPointerUp}
          onPointerCancel={handlers.onPointerCancel}
          onClick={handleClick}
        >
          {glyphOf(target)}
        </button>
      }
    />
  )
}, isEqual)
