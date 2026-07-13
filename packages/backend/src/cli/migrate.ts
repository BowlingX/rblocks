import { current } from 'graphile-migrate'

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export async function migrate(): Promise<void> {
  await current({
    connectionString: requiredEnv('OWNER_DATABASE_URL'),
    placeholders: {
      ':DB_ROLE_CLIENT': requiredEnv('DB_ROLE_CLIENT'),
      ':DB_ROLE_ANON': requiredEnv('DB_ROLE_ANON'),
      ':DB_ROLE_USER': requiredEnv('DB_ROLE_USER'),
      ':DB_ROLE_CLIENT_PASSWORD': requiredEnv('DB_ROLE_CLIENT_PASSWORD'),
    },
  })
}
