'use client'

import { createElement, type ReactNode, useEffect, useMemo } from 'react'

import { useLabelSourceResolver } from '@rblocks/core/internal/ui/form/json-form/field-label-context.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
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

type Runtime = ReturnType<typeof useBridge>['runtime']

function createDescribedForms() {
  let describedIn: string | null = null
  return {
    describe: (locale: string) => {
      describedIn = locale
    },
    staleIn: (locale: string) => {
      if (describedIn === null || describedIn === locale) return false
      describedIn = null
      return true
    },
  }
}

const describedForms = new WeakMap<
  Runtime,
  ReturnType<typeof createDescribedForms>
>()

/** Says `inspector.invalidated` once `locale` changes after a form was described in the session; returns what marks a form described in a locale. Every describer of a session shares the mark, so the session says it once. */
export function useStaleForms(locale: string) {
  const { runtime } = useBridge()
  const forms = getOrCreate(describedForms, runtime, createDescribedForms)
  useEffect(() => {
    if (forms.staleIn(locale)) runtime.emit('inspector.invalidated', {})
  }, [runtime, forms, locale])
  return forms.describe
}
