'use client'

import {
  createElement,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'

import { useLabelSourceResolver } from '@rblocks/core/internal/ui/form/json-form/field-label-context.js'
import { RawIntlProvider, useIntl } from 'react-intl'

import { useBridge } from '#bridge'
import { labelOf } from '#render'

import type { FormLanguage } from './component-form.js'

/** The page's language as the forms native shows are described in. */
export function useFormLanguage(): FormLanguage {
  const intl = useIntl()
  const resolve = useLabelSourceResolver()
  return useMemo(
    () => ({
      locale: intl.locale,
      resolve,
      label: (node: ReactNode) =>
        labelOf(
          typeof node === 'string'
            ? node
            : createElement(RawIntlProvider, { value: intl }, node),
        ),
    }),
    [intl, resolve],
  )
}

/** Says `inspector.invalidated` once `locale` changes after a form was described; returns what marks a form described in a locale. */
export function useStaleForms(locale: string) {
  const { runtime } = useBridge()
  const describedIn = useRef<string | null>(null)
  useEffect(() => {
    if (describedIn.current === null || describedIn.current === locale) return
    describedIn.current = null
    runtime.emit('inspector.invalidated', {})
  }, [runtime, locale])
  return useCallback((described: string) => {
    describedIn.current = described
  }, [])
}
