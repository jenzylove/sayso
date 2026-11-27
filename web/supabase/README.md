# Sayso database

Postgres on Supabase. One migration: `migrations/0001_init.sql`. It is safe to run more than once.

## Apply

Option 1, dashboard: open your project, go to SQL Editor, paste the contents of `migrations/0001_init.sql`, run.

Option 2, psql:

    psql "$SUPABASE_DB_URL" -f web/supabase/migrations/0001_init.sql

`SUPABASE_DB_URL` is the Postgres connection string from Project Settings, Database.

## Access model

Row level security is on for every table and there are no policies. Only the server, using `SUPABASE_SECRET_KEY`, can read or write. The browser never talks to the database. Public pages go through API routes.

The function `record_pin_failure` counts wrong PINs in one atomic statement and locks the family at 3.

`seed.sql` is empty on purpose. Demo data comes from scripts against the live chain.
