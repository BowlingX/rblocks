--!include functions/audit-collection-item.sql

create trigger _900_audit_created
  after insert on app_public.collection_item
  referencing new table as inserted
  for each statement execute function app_private.audit_collection_items_created();
