export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { registerRblocks } = await import('@rblocks/next/instrumentation')
    await registerRblocks({ app: () => import('./rblocks') })
  }
}
