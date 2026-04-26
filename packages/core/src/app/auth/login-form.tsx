import { ComponentProps } from 'react'

import { Form } from '@base-ui/react/form'

import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { Switch } from '#ui/form/switch'
import { Panel } from '#ui/panel'

import styles from './styles.module.css'

export type LoginFormValues = {
  email: string
  password: string
  rememberMe: boolean
}

type Props = ComponentProps<typeof Form<LoginFormValues>>

export const LoginForm = (props: Props) => {
  return (
    <Form {...props}>
      <Panel className={styles['root']}>
        <Panel.Header title="Login" />
        <Panel.Body className={styles['fields']}>
          <Field
            name="email"
            label="E-Mail-Address"
            render={<Input required type="email" />}
          />
          <Field
            name="password"
            label="Password"
            render={<Input required type="password" />}
          />
          <Field name="rememberMe" label="Rembember me">
            <Switch defaultChecked />
          </Field>
        </Panel.Body>
        <Panel.Footer>
          <Button variant="primary" type="submit">
            Login
          </Button>
        </Panel.Footer>
      </Panel>
    </Form>
  )
}
