import { setTimeout } from 'node:timers/promises'

export const SomeClientComponent = () => <div>Test</div>

export const fetch = async () => {
  return await setTimeout(1000)
}

export const SomeServerComponent = async () => {
  const submit = async () => {
    'use server'

    await fetch()
  }

  return <form onSubmit={submit}>Test</form>
}

export const registry = {
  someComponent: {
    client: SomeClientComponent,
    server: SomeServerComponent
  }
}
