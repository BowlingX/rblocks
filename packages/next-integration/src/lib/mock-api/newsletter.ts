const LATENCY_MS = 400
const MAX_SUBSCRIBERS = 5

const subscribers = new Set<string>()

export type SubscribeResult = 'subscribed' | 'duplicate'

export async function subscribeToNewsletter(
  email: string,
): Promise<SubscribeResult> {
  await new Promise((done) => setTimeout(done, LATENCY_MS))
  const key = email.trim().toLowerCase()
  if (subscribers.has(key)) return 'duplicate'
  if (subscribers.size >= MAX_SUBSCRIBERS) subscribers.clear()
  subscribers.add(key)
  return 'subscribed'
}
