import { expect, test } from 'vitest'

import { parseObservabilityEnv, tracesConfigured } from '#observability/env'

test('parses typed logging and tracing settings without supplying SDK exporter defaults', () => {
  expect(parseObservabilityEnv({})).toMatchObject({
    LOG_LEVEL: 'info',
    LOG_FORMAT: 'auto',
    OTEL_SDK_DISABLED: false,
    OTEL_EXPORTER_OTLP_ENDPOINT: undefined,
    OTEL_TRACES_SAMPLER: undefined,
    RBLOCKS_TRACE_INPUTS: undefined,
  })
  expect(
    parseObservabilityEnv({
      OTEL_SERVICE_NAME: 'custom-service',
      OTEL_SDK_DISABLED: 'true',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://jaeger:4318',
      OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
      OTEL_TRACES_SAMPLER: 'parentbased_traceidratio',
      OTEL_TRACES_SAMPLER_ARG: '0.1',
      RBLOCKS_TRACE_INPUTS: 'false',
      LOG_LEVEL: 'debug',
    }),
  ).toMatchObject({
    OTEL_SERVICE_NAME: 'custom-service',
    OTEL_SDK_DISABLED: true,
    OTEL_EXPORTER_OTLP_ENDPOINT: 'http://jaeger:4318',
    OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
    OTEL_TRACES_SAMPLER: 'parentbased_traceidratio',
    OTEL_TRACES_SAMPLER_ARG: '0.1',
    RBLOCKS_TRACE_INPUTS: false,
    LOG_LEVEL: 'debug',
  })
})

test.each([
  ['OTEL_EXPORTER_OTLP_ENDPOINT', 'not-a-url'],
  ['OTEL_EXPORTER_OTLP_PROTOCOL', 'invalid'],
  ['LOG_LEVEL', 'verbose'],
])('rejects invalid %s configuration', (name, value) => {
  expect(() => parseObservabilityEnv({ [name]: value })).toThrow(name)
})

test('reads OpenTelemetry values the way the SDK does', () => {
  expect(
    parseObservabilityEnv({
      LOG_LEVEL: 'WARN',
      OTEL_SDK_DISABLED: 'TRUE',
      OTEL_TRACES_SAMPLER: 'parentbased_jaeger_remote',
    }),
  ).toMatchObject({
    LOG_LEVEL: 'warn',
    OTEL_SDK_DISABLED: true,
    OTEL_TRACES_SAMPLER: 'parentbased_jaeger_remote',
  })
  expect(parseObservabilityEnv({ OTEL_SDK_DISABLED: '' })).toMatchObject({
    OTEL_SDK_DISABLED: false,
  })
})

test.each([
  [{}, false],
  [{ OTEL_EXPORTER_OTLP_ENDPOINT: 'http://jaeger:4318' }, true],
  [
    { OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: 'http://jaeger:4318/v1/traces' },
    true,
  ],
  [{ OTEL_TRACES_EXPORTER: 'console' }, true],
  [
    { OTEL_TRACES_EXPORTER: 'none', OTEL_EXPORTER_OTLP_ENDPOINT: 'http://a:1' },
    false,
  ],
  [
    { OTEL_SDK_DISABLED: 'true', OTEL_EXPORTER_OTLP_ENDPOINT: 'http://a:1' },
    false,
  ],
])('tracing is configured by %o: %s', (source, expected) => {
  expect(tracesConfigured(parseObservabilityEnv(source))).toBe(expected)
})
