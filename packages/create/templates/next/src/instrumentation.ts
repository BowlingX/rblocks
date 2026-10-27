import { createRegister } from '@rblocks/next/instrumentation'

export const register = createRegister({ app: () => import('./rblocks') })
