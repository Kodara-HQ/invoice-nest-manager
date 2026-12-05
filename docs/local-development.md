# Run the app on your own computer

This runs the app against a private local database on your machine, with the
new company tables already in place. Nothing touches the live site or the live
database, so you can test freely and throw it away afterwards.

## What you need

- **Git**
- **Node.js 20 or newer** (comes with `npm` and `npx`)
- **Docker Desktop**, installed and running. The local database runs in Docker.

The commands below work in a terminal on macOS or Linux, and in PowerShell on
Windows.

## 1. Get the code

```bash
git clone https://github.com/Kodara-HQ/invoice-nest-manager.git
cd invoice-nest-manager
git checkout claude/multitenant-companies
npm install --legacy-peer-deps
```

Use `--legacy-peer-deps`: a plain `npm install` currently stops with
`Cannot read properties of null (reading 'edgesOut')` on this project. If you
have [Bun](https://bun.sh), `bun install` works too.

## 2. Start a local database

Make a folder next to the app for the local database, and give it the two
schema files: the current tables, then the company tables.

```bash
cd ..
mkdir invoice-local-db
cd invoice-local-db
npx supabase init
mkdir supabase/migrations
cp ../invoice-nest-manager/drizzle/migrations/0000_migration.sql supabase/migrations/20261101000000_base.sql
cp ../invoice-nest-manager/docs/multitenancy-schema.sql supabase/migrations/20261201000000_companies.sql
npx supabase start
```

If `supabase init` asks about VS Code or IntelliJ settings, answer **N**.

The first `supabase start` downloads the database images and can take several
minutes. When it finishes it prints the local addresses and keys, and you
should have seen it apply both migration files.

## 3. Point the app at the local database

In the `invoice-nest-manager` folder, create a file named `.env.local`
containing exactly these lines. Git ignores this file, so it is never
committed, and it overrides `.env` only on your computer.

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH
```

That key is the Supabase CLI's standard key for a local database, not a
secret. If `npx supabase status` shows a different publishable key, use that
one instead.

## 4. Start the app

```bash
cd ../invoice-nest-manager
npm run dev
```

Open the address it prints, normally http://localhost:8080.

## 5. Try it

1. On the sign-in page choose **New here? Create an account** and sign up with
   any email and password. The local database confirms accounts
   automatically, so you are signed in straight away. Google sign-in does not
   work locally; use email and password.
2. Create a company, for example **The Fragrance Universe**.
3. Open **Team**, upload the logo, and invite a second email.
4. Sign out, create an account with that second email, and accept the invite.
5. Add a client, create an invoice and click **Download PDF**.

Emails such as password resets are not really sent locally; they appear in
the local mail viewer at http://127.0.0.1:54324. To browse the database, open
http://127.0.0.1:54323 (Supabase Studio).

## Stop or reset

- Stop the app: press `Ctrl+C` in its terminal.
- Stop the database (data is kept): `npx supabase stop` in `invoice-local-db`.
- Start again from an empty database: `npx supabase db reset` in `invoice-local-db`.
- Remove everything: stop both, delete `invoice-local-db`, and delete `.env.local`
  so the app uses the live database again.
