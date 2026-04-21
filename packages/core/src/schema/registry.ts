import { z } from 'zod'

import type { CMSFieldMeta } from './types.js'

export const cms = z.registry<CMSFieldMeta>()
