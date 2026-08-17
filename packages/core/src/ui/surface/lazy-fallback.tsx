import { Spinner } from '#ui/spinner'

import styles from './styles.module.css'

export function LazyFallback() {
  return (
    <div className={styles['lazyFallback']}>
      <Spinner />
    </div>
  )
}
