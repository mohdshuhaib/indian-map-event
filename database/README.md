# Database & Auth Setup Guide (Supabase)

## 1. Run Schema & Seed SQL
1. Open your Supabase project dashboard and go to **SQL Editor**.
2. Copy the contents of `schema.sql`, paste into a new query, and click **Run**.
3. Copy the contents of `seed.sql`, paste into a new query, and click **Run** to insert `Session 1`, 4 teams, and all 32 pre-loaded questions.

## 2. Admin Authentication (No Email Verification)
Create the default admin account without requiring email verification:

### Option A — Supabase Dashboard (Recommended)
1. Go to **Authentication -> Providers -> Email** and toggle **OFF** `Confirm email` (optional, or just auto-confirm below).
2. Go to **Authentication -> Users -> Add User -> Create new user**:
   - **Email:** `mapquestion@gmail.com`
   - **Password:** `admin@map`
   - Check **Auto Confirm User** (`true`).

### Option B — SQL Snippet (Supabase SQL Editor)
If you want to confirm an already-created user via SQL:
```sql
update auth.users
set email_confirmed_at = now()
where email = 'mapquestion@gmail.com';
```

## 3. Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase project URL and `anon` public key:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```
