/** Selects the first admin as a `SeedActor`. */
export const ADMIN_SQL = `(select json_build_object('userId', id, 'email', email, 'name', name, 'role', role, 'clientId', null)
     from app_auth."user" where role = 'admin' order by "createdAt" limit 1)`

/** Selects the id of the category with the most children. */
export const CATEGORY_PARENT_SQL = `(select i.data -> 'parent' ->> 'id' from app_public.collection_item i
     join app_public.collection c on c.id = i.collection_id
     where c.name = 'categories' and i.deleted_at is null and i.data -> 'parent' ->> 'id' is not null
     group by 1 order by count(*) desc limit 1)`
