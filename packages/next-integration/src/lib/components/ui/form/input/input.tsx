import { Input as BaseInput } from '@base-ui-components/react/input'
import clsx from 'clsx'

export default function Input({ className, ...rest }: BaseInput.Props) {
  return (
    <BaseInput
      className={clsx(
        'h-8 w-full rounded-md border border-gray-200 bg-gray-50 pr-2.5 pl-2.5 text-xs text-gray-900 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-blue-500 data-[invalid]:pr-8 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:focus-visible:outline-blue-500',
        className,
      )}
      {...rest}
    />
  )
}
