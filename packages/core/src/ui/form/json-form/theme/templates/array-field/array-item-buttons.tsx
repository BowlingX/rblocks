import type { MouseEvent } from 'react'
import { useCallback, useMemo } from 'react'

import {
  type ArrayFieldItemButtonsTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  buttonId,
} from '@rjsf/utils'

import { FormContextType } from '../form-context.js'
import { useStructuralArrayOps } from './use-structural-array-ops.js'

/** The `ArrayFieldItemButtonsTemplate` renders the copy/remove controls of an array item.
 *
 * @param props - The `ArrayFieldItemButtonsTemplateProps` props for the component
 */
export function ArrayFieldItemButtonsTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldItemButtonsTemplateProps<T, S, F>) {
  const {
    canAdd,
    disabled,
    hasCopy,
    hasRemove,
    fieldPathId,
    index,
    onCopyItem,
    onRemoveItem,
    readonly,
    registry,
    uiSchema,
  } = props

  const arrayPath = useMemo(() => fieldPathId.path.slice(0, -1), [fieldPathId])
  const ops = useStructuralArrayOps<T, S, F>(arrayPath, registry)

  const handleCopy = useCallback(
    (event: MouseEvent) => {
      if (!ops?.copy(index, event)) onCopyItem(event)
    },
    [ops, index, onCopyItem],
  )
  const handleRemove = useCallback(
    (event: MouseEvent) => {
      if (!ops?.remove(index, event)) onRemoveItem(event)
    },
    [ops, index, onRemoveItem],
  )

  const { CopyButton, RemoveButton } = registry.templates.ButtonTemplates

  return (
    <>
      {hasCopy && (
        <CopyButton
          id={buttonId(fieldPathId, 'copy')}
          className="rjsf-array-item-copy"
          disabled={disabled || readonly || !canAdd}
          onClick={handleCopy}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      {hasRemove && (
        <RemoveButton
          id={buttonId(fieldPathId, 'remove')}
          className="rjsf-array-item-remove"
          disabled={disabled || readonly}
          onClick={handleRemove}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
    </>
  )
}
