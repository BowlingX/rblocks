import { useCallback, useState } from 'react'

import { Outlet } from 'react-router'

import { useSession } from '#auth/client.jsx'
import { useAuthClient } from '#auth/client.jsx'
import { LoginForm, LoginFormValues } from '#auth/login-form.jsx'

export const App = () => {
  const { isPending, data } = useSession()
  const authClient = useAuthClient()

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

  if (!isPending && !data?.session) {
    return <LoginForm errors={errors} onFormSubmit={onFormSubmit} />
  }

  return (
    <div>
      <Outlet />
    </div>
  )
}
