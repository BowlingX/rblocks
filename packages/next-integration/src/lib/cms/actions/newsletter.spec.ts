import { beforeEach, describe, expect, it, vi } from 'vitest'

import { subscribeToNewsletter } from '@/lib/mock-api/newsletter'

import { type SubscribeState, subscribe } from './newsletter'

vi.mock('@/lib/mock-api/newsletter')

const idle: SubscribeState = { status: 'idle' }

function formData(email: string) {
  const data = new FormData()
  data.set('email', email)
  return data
}

describe('subscribe', () => {
  beforeEach(() => {
    vi.mocked(subscribeToNewsletter).mockReset().mockResolvedValue('subscribed')
  })

  it('rejects malformed addresses without reaching the api', async () => {
    await expect(subscribe(idle, formData(' nope '))).resolves.toEqual({
      status: 'invalid',
      email: 'nope',
    })
    expect(subscribeToNewsletter).not.toHaveBeenCalled()
  })

  it('subscribes valid addresses', async () => {
    await expect(
      subscribe(idle, formData('guest@adonis.example')),
    ).resolves.toEqual({ status: 'success' })
    expect(subscribeToNewsletter).toHaveBeenCalledWith('guest@adonis.example')
  })

  it('reports duplicates with the submitted address', async () => {
    vi.mocked(subscribeToNewsletter).mockResolvedValue('duplicate')
    await expect(
      subscribe(idle, formData('guest@adonis.example')),
    ).resolves.toEqual({ status: 'duplicate', email: 'guest@adonis.example' })
  })
})
