import { initializeLogging } from '@rblocks/core/logger'
import { registerOTel } from '@vercel/otel'
import { afterEach, expect, test, vi } from 'vitest'

import { parseEnv } from '#env.js'
import {
  propagationUrls,
  registerTelemetry,
} from '#instrumentation/telemetry.js'

vi.mock('@vercel/otel', () => ({ registerOTel: vi.fn() }))
vi.mock('@rblocks/core/logger', () => ({ initializeLogging: vi.fn() }))
vi.mock('#instrumentation/http.js', () => ({
  httpInstrumentations: vi.fn(() => []),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  Reflect.deleteProperty(globalThis, Symbol.for('@rblocks/next-telemetry'))
})

test('propagates to exact configured origins including local revalidation', () => {
  const urls = propagationUrls(
    parseEnv({
      RBLOCKS_TRACE_PROPAGATION_ORIGINS:
        'https://api.example.com, https://other.example.com/path',
    }),
  )
  expect(urls).toContain('http://localhost:9005/')
  expect(urls).toContain('http://127.0.0.1:3000/')
  expect(urls).toContain('https://api.example.com/')
  expect(
    urls.some((url) => 'https://api.example.com.evil.invalid/'.startsWith(url)),
  ).toBe(false)
})

test('registers once and preserves application exporter and fetch options', () => {
  const env = parseEnv()
  registerTelemetry(env, {
    serviceName: 'site',
    instrumentationConfig: {
      fetch: {
        ignoreUrls: ['/health'],
        propagateContextUrls: ['https://extra.example/'],
      },
    },
  })
  registerTelemetry(env)
  expect(initializeLogging).toHaveBeenLastCalledWith(
    expect.objectContaining({ OTEL_SERVICE_NAME: 'site' }),
  )
  expect(registerOTel).toHaveBeenCalledOnce()
  expect(registerOTel).toHaveBeenCalledWith(
    expect.objectContaining({
      serviceName: 'site',
      instrumentationConfig: {
        fetch: {
          ignoreUrls: ['/health'],
          propagateContextUrls: expect.arrayContaining([
            'http://localhost:9005/',
            'https://extra.example/',
          ]),
        },
      },
    }),
  )
})

test('can leave SDK ownership to the host or disable tracing through the environment', () => {
  registerTelemetry(parseEnv(), false)
  registerTelemetry(parseEnv({ OTEL_SDK_DISABLED: 'true' }))
  expect(registerOTel).not.toHaveBeenCalled()
})

test('uses the configured service name without changing the process environment', () => {
  vi.stubEnv('OTEL_SERVICE_NAME', 'environment-service')
  registerTelemetry(parseEnv({ OTEL_SERVICE_NAME: 'configured-service' }))
  expect(registerOTel).toHaveBeenCalledWith(
    expect.objectContaining({ serviceName: 'configured-service' }),
  )
  expect(initializeLogging).toHaveBeenCalledWith(
    expect.objectContaining({ OTEL_SERVICE_NAME: 'configured-service' }),
  )
  expect(process.env['OTEL_SERVICE_NAME']).toBe('environment-service')
})
