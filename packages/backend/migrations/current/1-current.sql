drop function if exists app_public.create_page_with_document(uuid, text, text, text, uuid, bytea, text, uuid);
drop function if exists app_public.create_template_with_document(uuid, bytea, text, text, text, uuid);

--!include functions/document-create.sql
--!include functions/document-tree.sql
--!include functions/symbol-tree.sql
--!include functions/template-tree.sql
