/** An editor who may change content and read the audit log. */
export const editorSession = {
  session: { id: 'session' },
  user: { id: 'editor' },
  permissions: ['content_read', 'content_write', 'audit_read'],
}
