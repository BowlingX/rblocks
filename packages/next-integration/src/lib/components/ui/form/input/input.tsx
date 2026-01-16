import { Input as BaseInput } from '@base-ui/react/input';
import clsx from 'clsx';
import styles from './styles.module.css';

export default function Input({ className, ...rest }: BaseInput.Props) {
  return <BaseInput className={clsx(styles.input, className)} {...rest} />;
}
