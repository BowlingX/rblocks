import { createRegister } from '@rblocks/next/instrumentation'

const registerRuntime = createRegister()

export async function register() {
  // E2E requests use testmode's backend; background subscriptions have no test context.
  if (process.env['RBLOCKS_E2E'] !== '1') await registerRuntime()
}
