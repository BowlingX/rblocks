export const APP_URL = 'http://localhost:3000'

export const DEFAULT_PORTS = {
  backend: 9005,
  s3: 9010,
  imgproxy: 9020,
  mail: 1080,
  jaeger: 16686,
  otlp: 4318,
}

export type StackPorts = typeof DEFAULT_PORTS

export const localUrl = (port: number) => `http://localhost:${port}`

export const INFRA_SERVICES = [
  'pod',
  'postgres',
  'rustfs',
  'rustfs-init',
  'imgproxy',
  'mailcrab',
  'jaeger',
]
