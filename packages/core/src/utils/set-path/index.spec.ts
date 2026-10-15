import { expect, it } from 'vitest'

import { setPath } from './index.js'

it('writes nothing through a prototype key, whatever the path syntax', () => {
  setPath({}, 'constructor[prototype].polluted', 'yes')
  setPath({}, ['constructor', 'prototype', 'polluted'], 'yes')
  expect(Object.prototype).not.toHaveProperty('polluted')
})
