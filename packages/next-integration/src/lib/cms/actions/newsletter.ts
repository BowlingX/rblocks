'use server'

import * as z from 'zod'

import { subscribeToNewsletter } from '@/lib/mock-api/newsletter'

export type SubscribeStatus = 'idle' | 'success' | 'invalid' | 'duplicate'

export interface SubscribeState {
  status: SubscribeStatus
  email?: string
}

const emailSchema = z.email()

export async function subscribe(
  _previous: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  const email = String(formData.get('email') ?? '').trim()
  if (!emailSchema.safeParse(email).success) return { status: 'invalid', email }
  const result = await subscribeToNewsletter(email)
  return result === 'duplicate'
    ? { status: 'duplicate', email }
    : { status: 'success' }
}
