import { findInvalidTrustedProxies } from '@better-auth/core/utils/ip'
import {
  anchorSchema,
  assetMimeTypesMatching,
  KNOWN_ASSET_MIME_TYPES,
} from '@rblocks/core/cms/assets'
import { parseEnv } from 'znv'
import * as z from 'zod'

import { telemetryConfig } from '#observability/env.js'

/** http(s) with any host: `z.httpUrl()` demands a public domain, which rules out localhost. */
const httpUrl = z.url({ protocol: /^https?$/u })
const postgresUrl = z.url({ protocol: /^postgres(ql)?$/u })
const redisUrl = z.url({ protocol: /^rediss?$/u })

const appConfig = parseEnv(process.env, {
  TRUSTED_ORIGINS: z.array(z.string()),
  ALLOWED_HOSTS: z.array(z.string()),
  DATABASE_URL: postgresUrl,
  OWNER_DATABASE_URL: postgresUrl,
  PG_POOL_MAX: z.coerce.number().int().positive().default(8),
  PG_AUTH_POOL_MAX: z.coerce.number().int().positive().default(3),
  /** Milliseconds one API statement may run before Postgres cancels it; 0 turns the limit off. */
  PG_STATEMENT_TIMEOUT: z.coerce.number().int().nonnegative().default(60_000),
  /** Largest GraphQL request with a credential, such as a collection import; requests without one are limited to 1 MiB. */
  GRAPHQL_MAX_BODY_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(32 * 1024 * 1024),
  /** Whether clients may read the GraphQL schema; by default only in development. */
  GRAPHQL_INTROSPECTION: z.boolean().optional(),
  /** Milliseconds one GraphQL operation may take to plan; 0 turns the limit off. */
  GRAPHQL_PLANNING_TIMEOUT: z.coerce.number().int().nonnegative().default(500),
  /** Milliseconds a GraphQL operation may run before its remaining steps are skipped; 0 turns the limit off. */
  GRAPHQL_EXECUTION_TIMEOUT: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(60_000),
  WORKER_MAX_POOL_SIZE: z.coerce.number().int().positive().default(4),
  REDIS_URL: redisUrl.optional(),
  GRAPHILE_ENV: z.enum(['development', 'production']).default('production'),
  DB_ROLE_USER: z.string(),
  DB_ROLE_ANON: z.string(),
  AUTH_ISSUER: httpUrl,
  AUTH_AUDIENCE: httpUrl,
  /** URL of the app hosting the editor SPA, the OAuth login and consent screens live there. */
  APP_URL: httpUrl,
  /** Exact site origins allowed to receive editor preview credentials. */
  PREVIEW_ORIGINS: z
    .array(httpUrl)
    .default([])
    .transform((urls) => urls.map((url) => new URL(url).origin)),
  PREVIEW_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .max(3600)
    .default(300),
  /** Extra RFC 8707 resources tokens may be audience-bound to, e.g. an MCP endpoint. */
  MCP_RESOURCES: z.array(httpUrl).default([]),
  /** Derive the request origin from `x-forwarded-*`. Only enable behind a proxy that overwrites them. */
  TRUSTED_PROXY_HEADERS: z.boolean().default(false),
  /** Accept Client ID Metadata Documents, so a client_id URL identifies a client by domain ownership. */
  CIMD_ENABLED: z.boolean().default(true),
  /** Headers checked in order for the client IP used by auth rate limiting; x-forwarded-for, which carries the connection address, is always checked last. */
  CLIENT_IP_HEADERS: z.array(z.string()).default(['x-forwarded-for']),
  /** CIDR ranges of reverse proxies in front of the backend; forwarded-for chains are resolved past them. */
  TRUSTED_PROXIES: z
    .array(z.string().trim())
    .default([])
    .refine((entries) => findInvalidTrustedProxies(entries).length === 0, {
      error: 'TRUSTED_PROXIES entries must be IP addresses or CIDR ranges',
    }),
  /** Force auth rate limiting on or off; by default it is on in production only. */
  AUTH_RATE_LIMIT: z.boolean().optional(),
  PUBLISH_HISTORY_KEEP_RECENT: z.coerce.number().int().positive().default(20),
  PUBLISH_HISTORY_KEEP_MONTHLY_FOR_DAYS: z.coerce
    .number()
    .int()
    .positive()
    .default(365),
  APP_NAME: z.string().default('rblocks'),
  PORT: z.coerce.number().int().positive().default(9005),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_SECURE: z.boolean().default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().default('Blocks <no-reply@localhost>'),
  PASSKEY_RP_ID: z.string().optional(),
  PASSKEY_ORIGINS: z.array(z.string()).optional(),
  S3_ENDPOINT: httpUrl.optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.boolean().default(true),
  S3_PUBLIC_URL: httpUrl.optional(),
  IMGPROXY_URL: httpUrl.optional(),
  /** Where the backend itself fetches imgproxy renditions, such as a private-network address; signed URLs keep `IMGPROXY_URL`. */
  IMGPROXY_INTERNAL_URL: httpUrl.optional(),
  IMGPROXY_KEY: z.hex().optional(),
  IMGPROXY_SALT: z.hex().optional(),
  /** Turns the asset watermark feature on; needs a mark image on imgproxy (`IMGPROXY_WATERMARK_PATH`). Off hides it in the editor and never bakes a mark. */
  ASSET_WATERMARK_ENABLED: z.boolean().default(false),
  /** Opacity of the watermark imgproxy bakes into watermarked images. */
  ASSET_WATERMARK_OPACITY: z.coerce.number().gt(0).max(1).default(0.5),
  /** Size of the watermark as a fraction of the delivered image. */
  ASSET_WATERMARK_SCALE: z.coerce.number().gt(0).max(1).default(0.1),
  /** Distance of the watermark from the image edge as a fraction of the delivered image. */
  ASSET_WATERMARK_OFFSET: z.coerce.number().min(0).lt(1).default(0.02),
  /** Where the watermark sits unless an asset or a placement picks an allowed position. */
  ASSET_WATERMARK_POSITION: anchorSchema.default('ne'),
  /** Positions an asset or a placement may move the watermark to. */
  ASSET_WATERMARK_POSITIONS: z
    .array(anchorSchema)
    .default(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']),
  /** Cache buster of the mark image, bump it when the file on imgproxy is swapped. */
  ASSET_WATERMARK_VERSION: z
    .string()
    .regex(/^[\w.-]{1,32}$/u)
    .default('1'),
  /** Longest edge (px) of the marked rendition the public download serves for a watermarked image. */
  ASSET_DOWNLOAD_MAX_SIZE: z.coerce
    .number()
    .int()
    .positive()
    .max(5000)
    .default(4096),
  ASSET_THUMBNAIL_SIZE: z.coerce.number().int().positive().default(640),
  ASSET_PREVIEW_SIZE: z.coerce.number().int().positive().default(1600),
  ASSET_UPLOAD_URL_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  ASSET_DOWNLOAD_URL_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(300),
  ASSET_MAX_BYTES_IMAGE: z.coerce
    .number()
    .int()
    .positive()
    .default(50 * 1024 * 1024),
  ASSET_MAX_BYTES_VIDEO: z.coerce
    .number()
    .int()
    .positive()
    .default(2 * 1024 * 1024 * 1024),
  ASSET_MAX_BYTES_OTHER: z.coerce
    .number()
    .int()
    .positive()
    .default(100 * 1024 * 1024),
  ASSET_MAX_BYTES_SVG: z.coerce
    .number()
    .int()
    .positive()
    .default(2 * 1024 * 1024),
  /** Upload types to accept, as exact types or `type/*` patterns over the built-in registry. */
  ASSET_ACCEPTED_MIME_TYPES: z
    .array(
      z
        .string()
        .refine((pattern) => assetMimeTypesMatching([pattern]).length > 0, {
          error: `ASSET_ACCEPTED_MIME_TYPES entries must match a known type: ${KNOWN_ASSET_MIME_TYPES.join(', ')}`,
        }),
    )
    .default(KNOWN_ASSET_MIME_TYPES)
    .transform(assetMimeTypesMatching),
  ASSET_PENDING_TTL_HOURS: z.coerce.number().int().positive().default(24),
  ASSET_MAX_PENDING_PER_USER: z.coerce.number().int().positive().default(20),
  ASSET_TRASH_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  /** Days a replaced file of an asset stays restorable as a version. */
  ASSET_VERSION_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  /** Days a deleted collection item stays restorable once it is no longer live. */
  COLLECTION_ITEM_RETENTION_DAYS: z.coerce
    .number()
    .int()
    .positive()
    .default(30),
  /** Days after its deletion before a trashed page, symbol or template that is no longer live is deleted permanently. */
  CONTENT_TRASH_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  /** Largest accepted profile picture upload, in bytes. */
  AVATAR_MAX_BYTES: z.coerce.number().int().positive().default(5_242_880),
  /** Edge length in pixels of the square profile picture rendition. */
  AVATAR_SIZE: z.coerce.number().int().positive().default(256),
  OAUTH_CLIENT_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  /** Audit rows older than this are pruned, except deletion rows the trash still restores from. */
  AUDIT_LOG_RETENTION_DAYS: z.coerce.number().int().positive().default(365),
  /** How long an invitation link stays valid. */
  INVITE_TTL_HOURS: z.coerce.number().int().positive().default(168),
  /** Seconds after sign-in in which sensitive actions need no re-authentication; 0 turns the check off. */
  SESSION_FRESH_AGE: z.coerce.number().int().nonnegative().default(86_400),
  /** Seconds between moving a session's last activity and expiry forward. */
  SESSION_UPDATE_AGE: z.coerce.number().int().positive().default(3_600),
  /** Grace after a session expires before its row is swept. */
  SESSION_RETENTION_DAYS: z.coerce.number().int().positive().default(1),
  /** Grace after an OAuth token expires or is revoked before its row is swept. */
  OAUTH_TOKEN_RETENTION_DAYS: z.coerce.number().int().positive().default(7),
  HTTPS_KEY_FILE: z.string().optional(),
  HTTPS_CERT_FILE: z.string().optional(),
  /** Optional auto classification for images (generates tags, alt-text's etc.) */
  ANTHROPIC_API_KEY: z.string().optional(),
  ASSET_CLASSIFICATION_MODEL: z.string().default('claude-haiku-4-5'),
  /** Images one uploader may have classified per day; later ones skip classification. */
  ASSET_CLASSIFICATION_DAILY_LIMIT_PER_USER: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(500),
  /** Images the whole deployment may have classified per day. */
  ASSET_CLASSIFICATION_DAILY_LIMIT: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(5000),
})

export const config = { ...appConfig, ...telemetryConfig }
