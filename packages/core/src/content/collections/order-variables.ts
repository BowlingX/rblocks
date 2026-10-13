/** The order variables of a read. */
export const orderVariables = (args: {
  orderBy?: string | null
  direction?: 'asc' | 'desc'
}) => ({ sort: args.orderBy ?? null, desc: args.direction === 'desc' })
