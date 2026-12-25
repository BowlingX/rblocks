'use client'

import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
} from 'react'

import type { VariantProps } from 'cva'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { PopupScope } from '#ui/popover/popup-scope.jsx'
import { mergeRefs } from '#utils/merge-refs.js'

import { PopupSurface } from './dialog-popup-surface.js'
import { popup } from './dialog-popup-variants.js'
import styles from './styles.module.css'

type PopupVariants = VariantProps<typeof popup>

interface DialogPopupProps
  extends ComponentProps<typeof BaseDialog.Popup>, PopupVariants {
  children?: ReactNode
}

export function Popup({
  size,
  className,
  children,
  ref,
  initialFocus,
  ...rest
}: DialogPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null)
  const mergedRef = useMemo(() => mergeRefs(popupRef, ref), [ref])
  const focusSelfOnTouchOrLoading = useCallback(
    (interactionType: string) =>
      interactionType === 'touch' ||
      popupRef.current?.querySelector(`.${styles['loading']}`)
        ? popupRef.current
        : true,
    [],
  )
  return (
    <BaseDialog.Popup
      {...rest}
      ref={mergedRef}
      initialFocus={initialFocus ?? focusSelfOnTouchOrLoading}
      className={popup({ size, class: className })}
    >
      <PopupScope>
        <PopupSurface>{children}</PopupSurface>
      </PopupScope>
    </BaseDialog.Popup>
  )
}
