import { useEffect, useRef } from 'react'

import { type ErrorSchema, toErrorList } from '@rjsf/utils'

import { useFormNavigationOptional } from './form-navigation-context.js'
import { propertyToFieldId } from './templates/error-list/index.js'

export function useExtraErrorsFocus(
  extraErrors: ErrorSchema | undefined,
  idPrefix: string,
) {
  const navigation = useFormNavigationOptional()
  const previousRef = useRef(extraErrors)

  useEffect(() => {
    const previous = previousRef.current
    previousRef.current = extraErrors
    if (!extraErrors || extraErrors === previous) return

    const [firstError] = toErrorList(extraErrors)
    if (!firstError) return

    void navigation?.navigateToField(
      propertyToFieldId(firstError.property, idPrefix),
    )
  }, [extraErrors, idPrefix, navigation])
}
