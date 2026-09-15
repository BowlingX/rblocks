import { extendSchema, gql } from 'postgraphile/utils'

// Computed columns land on the concrete types of a single-table interface;
// the actor is common to every event, so consumers read it without fragments.
export const AuditEventInterfacePlugin = extendSchema(
  () => ({
    typeDefs: gql`
      extend interface AuditEvent {
        """
        The user who performed the action. Null for system actions.
        """
        actor: UserProfile
      }
    `,
  }),
  'AuditEventInterfacePlugin',
)
