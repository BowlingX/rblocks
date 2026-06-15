-- This will be executed after a reset of the database.
-- Mainly intended for CI/CD as we already create the roles when we initialize postgres locally

BEGIN;
DO
$do$
    BEGIN
        IF NOT EXISTS (
            SELECT
            FROM   pg_catalog.pg_roles
            WHERE  rolname = ':DB_ROLE_CLIENT') THEN
            CREATE USER ":DB_ROLE_CLIENT" WITH PASSWORD ':DB_ROLE_CLIENT_PASSWORD';
        END IF;
        IF NOT EXISTS (
            SELECT
            FROM   pg_catalog.pg_roles
            WHERE  rolname = ':DB_ROLE_ANON') THEN
            CREATE ROLE ":DB_ROLE_ANON";
        END IF;
        IF NOT EXISTS (
            SELECT
            FROM   pg_catalog.pg_roles
            WHERE  rolname = ':DB_ROLE_USER') THEN
            CREATE ROLE ":DB_ROLE_USER";
        END IF;
        GRANT ":DB_ROLE_ANON" TO ":DB_ROLE_USER";
        GRANT ":DB_ROLE_USER" TO ":DB_ROLE_CLIENT";
        REVOKE ALL ON DATABASE ":DATABASE_NAME" FROM public;
        GRANT CONNECT ON DATABASE ":DATABASE_NAME" TO ":DB_ROLE_CLIENT";
    END
$do$;
COMMIT;
