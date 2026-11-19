import { useCallback, useEffect, useMemo, useState } from 'react'

import type * as Y from 'yjs'

import { IntlProvider } from 'react-intl'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'
import type { YMapProxy } from '#yjs'

import { getFormSnapshot } from '#cms'
import { JsonForm, YjsFormProvider } from '#ui/form/json-form'
import { ThemeProvider } from '#ui/theme'

import { useYjsFormBinding } from '../yjs-form-binding.js'

interface YjsFormHarnessProps<T extends Record<string, unknown>> {
  ymap: Y.Map<unknown>
  proxy: YMapProxy<T>
  formProps: ConvertedSchema
}

/** A JsonForm bound to a Yjs proxy the way the sidebar binds it. */
export function YjsFormHarness<T extends Record<string, unknown>>({
  ymap,
  proxy,
  formProps,
}: YjsFormHarnessProps<T>) {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const handler = () => setVersion((v) => v + 1)
    ymap.observeDeep(handler)
    return () => ymap.unobserveDeep(handler)
  }, [ymap])
  const getProxy = useCallback(() => proxy, [proxy])
  const { pendingFormData, registerFieldPath, handleChange } =
    useYjsFormBinding(getProxy)
  const formData = useMemo(() => {
    void version
    return getFormSnapshot(proxy)
  }, [proxy, version])

  return (
    <IntlProvider locale="en" defaultLocale="en">
      <ThemeProvider>
        <YjsFormProvider
          proxy={proxy}
          deferStructural={pendingFormData !== null}
          registerFieldPath={registerFieldPath}
        >
          <JsonForm
            popoverPosition="left"
            formData={pendingFormData ?? formData}
            schema={formProps.jsonSchema}
            uiSchema={formProps.uiSchema}
            validator={formProps.validator}
            onChange={handleChange}
          />
        </YjsFormProvider>
      </ThemeProvider>
    </IntlProvider>
  )
}
