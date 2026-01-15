import { Input as BaseInput } from '@base-ui/react/input'
import styles from './styles.module.css'
import clsx from 'clsx'

export default function Input({ className, ...rest }: BaseInput.Props) {
  return <BaseInput className={clsx(styles.input, className)} {...rest} />
}
