import { useCallback, useRef, useState } from 'react'

import { FormActions } from '@base-ui/react'
import { Outlet } from 'react-router'

import { useSession } from '#app/auth/client.jsx'
import { useAuthClient } from '#app/auth/client.jsx'
import { LoginForm, LoginFormValues } from '#app/auth/login-form.jsx'

export const App = () => {
  const { isPending, data } = useSession()
  const authClient = useAuthClient()

  const ref = useRef<FormActions>(null)

  const [errors, setErrors] = useState<Record<string, string> | undefined>()
  const onFormSubmit = useCallback(
    async ({ email, password }: LoginFormValues) => {
      setErrors(undefined)
      const result = await authClient.signIn.email({ email, password })
      if (result.error) {
        setErrors({ password: 'Invalid credentials' })
      }
    },
    [authClient],
  )

  const onChangeResetErrors = useCallback(() => {
    if (errors) {
      setErrors(undefined)
    }
  }, [errors, setErrors])

  if (!isPending && !data?.session) {
    return (
      <LoginForm
        onChange={onChangeResetErrors}
        actionsRef={ref}
        errors={errors}
        onFormSubmit={onFormSubmit}
      />
    )
  }

  return (
    <div>
      <Outlet />
    </div>
  )
}
