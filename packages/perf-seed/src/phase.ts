/** Runs one step of the seed and logs how long it took. */
export async function phase<T>(name: string, run: () => Promise<T>) {
  const start = performance.now()
  const result = await run()
  console.log(`${name}: ${((performance.now() - start) / 1000).toFixed(1)} s`)
  return result
}
