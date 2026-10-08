import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import { type RegistryInput, resolveRegistryInput } from '#app/registry'

export function useRegistryInput<T>(input: RegistryInput<T>) {
  const intl = useIntl()
  return useMemo(() => resolveRegistryInput(input, { intl }), [input, intl])
}
