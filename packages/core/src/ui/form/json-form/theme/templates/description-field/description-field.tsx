import type {
  DescriptionFieldProps,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import styles from './styles.module.css'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

export function DescriptionFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: DescriptionFieldProps<T, S, F>) {
  const { id, description } = props
  if (!description) {
    return null
  }
  return (
    <span id={id} className={styles['root']}>
      {description}
    </span>
  )
}
