import { Database } from '@hocuspocus/extension-database';
import { Server } from '@hocuspocus/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const server = new Server({
  port: 9000,

  extensions: [
    new Database({
      fetch: async ({ documentName }) => {
        const result = await pool.query(
          'select data from app_public.document WHERE id = $1',
          [documentName],
        );
        return result.rows[0]?.data ?? null;
      },
      store: async ({ documentName, state }) => {
        await pool.query(
          `insert into app_public.document (id, data, created_at) 
           values ($1, $2, now())
           on conflict (id)
           do update set data = $2, updated_at = now()`,
          [documentName, state],
        );
      },
    }),
  ],
});

server.listen();
