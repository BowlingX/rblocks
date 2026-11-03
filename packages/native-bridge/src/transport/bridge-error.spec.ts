import { expect, it } from 'vitest'

import { BridgeError } from './bridge-error.js'

it('carries its code and issues', () => {
  const issues = [{ message: 'Required', path: ['title'] }]
  const error = new BridgeError({ code: 'rejected', message: 'No', issues })
  expect(error).toBeInstanceOf(Error)
  expect(error.name).toBe('BridgeError')
  expect(error.toInfo()).toEqual({ code: 'rejected', message: 'No', issues })
})

it('leaves out issues it does not have', () => {
  const error = new BridgeError({ code: 'read_only', message: 'Read only' })
  expect(error.toInfo()).toEqual({ code: 'read_only', message: 'Read only' })
})
