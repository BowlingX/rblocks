import { extendSchema, gql } from 'postgraphile/utils'

// Computed columns land on the concrete types of a single-table interface;
// actor and viaClient are shared by every event, so no fragments are needed.
export const AuditEventInterfacePlugin = extendSchema(
  () => ({
    typeDefs: gql`
      extend interface AuditEvent {
        """
        The user who performed the action. Null for system actions.
        """
        actor: UserProfile

        """
        The OAuth client the actor acted through; a deleted client keeps its last name. Null when \`viaClientId\` is.
        """
        viaClient: OauthClientProfile
      }
    `,
  }),
  'AuditEventInterfacePlugin',
)
