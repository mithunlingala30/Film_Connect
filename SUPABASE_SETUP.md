# Supabase setup

1. Create a project at supabase.com.
2. SQL Editor: run `supabase/migrations/20261231000000_init.sql` once on the empty project.
3. Development only: run `supabase/seed.sql` for sample data. It creates accounts with a public password, so never run it on production.
4. Authentication > URL Configuration: set **Site URL** to your app's address and add it (and `http://localhost:8443/**`) under **Redirect URLs**.
5. Authentication > Providers > Email: keep "Confirm email" on. Set up custom SMTP before launch; the built-in mailer is heavily rate limited.
6. `cp .env.example .env.local`, fill in the project URL and publishable key (Settings > API Keys).
7. `pnpm install && pnpm dev`

With the Supabase CLI instead: `supabase init`, `supabase link`, `supabase db push`. `supabase db reset` (local) applies the migration and the seed.

## Sample accounts (password `FilmConnect@123`)
| Email | Role |
|---|---|
| admin@filmconnect.test | Administrator |
| priya@filmconnect.test | Writer, Producer, Actor |
| arjun@filmconnect.test | Director |
| meera@filmconnect.test | Actor |
| vikram@, ananya@, aditi@filmconnect.test | Cinematographer, Writers |

## Make yourself an admin
    insert into public.admins select id from auth.users where email = 'you@example.com';
