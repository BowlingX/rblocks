'use client'

import { useCallback, useRef, useState } from 'react'

import type { FormActions } from '@base-ui/react/form'

import { useAuthClient } from '#app/auth/client.jsx'
import { LoginForm, LoginFormValues } from '#app/auth/login-form.jsx'
import { AnonymousLayout } from '#app/layouts/anonymous-layout'

export const LoginScreen = () => {
  const authClient = useAuthClient()
  const formActionsRef = useRef<FormActions>(null)
  const [errors, setErrors] = useState<Record<string, string> | undefined>()

  const onFormSubmit = useCallback(
    async ({ email, password, rememberMe }: LoginFormValues) => {
      setErrors(undefined)
      const result = await authClient.signIn.email({
        email,
        password,
        rememberMe,
      })
      if (result.error) {
        setErrors({ password: 'Invalid credentials' })
      }
    },
    [authClient],
  )

  const onChangeResetErrors = useCallback(() => {
    setErrors((current) => (current ? undefined : current))
  }, [])

  return (
    <AnonymousLayout>
      <LoginForm
        onChange={onChangeResetErrors}
        actionsRef={formActionsRef}
        errors={errors}
        onFormSubmit={onFormSubmit}
      />
    </AnonymousLayout>
  )
}
