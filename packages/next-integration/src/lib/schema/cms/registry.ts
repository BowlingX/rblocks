import { z } from 'zod'
import type { CMSFieldMeta } from './types'

export const cms = z.registry<CMSFieldMeta>()
