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
  Reflect.deleteProperty(globalThis, Symbol.for('@rblocks/process-shared'))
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

const exporting = { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector:4318' }

test('registers once and preserves application exporter and fetch options', async () => {
  const env = parseEnv(exporting)
  await registerTelemetry(env, {
    serviceName: 'site',
    instrumentationConfig: {
      fetch: {
        ignoreUrls: ['/health'],
        propagateContextUrls: ['https://extra.example/'],
      },
    },
  })
  await registerTelemetry(env)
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

test('registers nothing without an exporter, when disabled, or when the host owns the SDK', async () => {
  await registerTelemetry(parseEnv())
  await registerTelemetry(parseEnv(exporting), false)
  await registerTelemetry(parseEnv({ ...exporting, OTEL_SDK_DISABLED: 'true' }))
  expect(registerOTel).not.toHaveBeenCalled()
})

test('uses the configured service name without changing the process environment', async () => {
  vi.stubEnv('OTEL_SERVICE_NAME', 'environment-service')
  await registerTelemetry(
    parseEnv({ ...exporting, OTEL_SERVICE_NAME: 'configured-service' }),
  )
  expect(registerOTel).toHaveBeenCalledWith(
    expect.objectContaining({ serviceName: 'configured-service' }),
  )
  expect(initializeLogging).toHaveBeenCalledWith(
    expect.objectContaining({ OTEL_SERVICE_NAME: 'configured-service' }),
  )
  expect(process.env['OTEL_SERVICE_NAME']).toBe('environment-service')
})
