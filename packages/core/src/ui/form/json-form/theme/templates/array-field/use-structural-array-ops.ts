import type { MouseEvent } from 'react'
import { useMemo } from 'react'

import type {
  FieldPathList,
  RJSFSchema,
  Registry,
  StrictRJSFSchema,
} from '@rjsf/utils'

import type { YArrayProxy } from '#yjs'

import { useYjsFormContext } from '#ui/form/json-form/theme/yjs-form-context.js'

import { FormContextType } from '../form-context.js'

export interface StructuralArrayOps {
  copy: (index: number, event?: MouseEvent) => boolean
  remove: (index: number, event?: MouseEvent) => boolean
}

export function useStructuralArrayOps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(
  arrayPath: FieldPathList,
  registry: Registry<T, S, F>,
): StructuralArrayOps | null {
  const yjs = useYjsFormContext()
  const setFieldValue = registry.formContext?.setFieldValue

  return useMemo(() => {
    if (!yjs || yjs.deferStructural || !setFieldValue) return null
    if (arrayPath.length === 0) return null
    const { getList } = yjs

    const run = (
      event: MouseEvent | undefined,
      mutate: (list: YArrayProxy<unknown>) => void,
    ) => {
      const list = getList(arrayPath)
      if (!list) return false
      event?.preventDefault()
      mutate(list)
      setFieldValue(arrayPath, list.toJSON())
      return true
    }

    return {
      copy: (index, event) => run(event, (list) => list.duplicateAt(index)),
      remove: (index, event) => run(event, (list) => list.splice(index, 1)),
    }
  }, [yjs, setFieldValue, arrayPath])
}
