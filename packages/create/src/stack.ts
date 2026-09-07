export const APP_URL = 'http://localhost:3000'

const PORTS = { backend: 9005, s3: 9010, imgproxy: 9020, mail: 1080 }

export const BACKEND_URL = `http://localhost:${PORTS.backend}`

export const MAIL_URL = `http://localhost:${PORTS.mail}`

export const REQUIRED_PORTS = Object.values(PORTS)

export const INFRA_SERVICES = [
  'pod',
  'postgres',
  'rustfs',
  'rustfs-init',
  'imgproxy',
  'mailcrab',
]
