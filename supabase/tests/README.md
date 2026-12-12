# Leaderboard tests (local Postgres, never the live database)

```sh
createdb lbtest
psql -d lbtest -f supabase/tests/stub_auth.sql -f supabase/schema.sql -f supabase/leaderboard.sql
psql -d lbtest -At -f supabase/tests/leaderboard_test.sql   # RPC rules: one attempt, ties, opt in/out, privacy, weekly reset
node supabase/tests/challenge_diff.js                       # browser score == server score == existing decision grade
```
`stub_auth.sql` fakes the bits of Supabase the SQL needs (`auth.users`, `auth.uid()`, the anon/authenticated roles).
`challenge_diff.js` shells out to `psql -d lbtest` as the postgres user; adjust the `sql()` helper for your setup.
