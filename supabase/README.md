# Supabase setup (once, about ten minutes)

The page saves every answer to a Supabase project (a hosted Postgres database). Until the tables below exist and
the two values in `config.js` point at the project, the page cannot save to it: with empty values in `config.js` it
runs in local-only mode, where answers stay in each reviewer's browser and a yellow banner says so.

## The steps

1. **Choose the project.** Reuse the project that already serves the other rating sites: every table and function
   here carries the prefix `lebrev_`, so nothing of those sites is touched.
2. **Open the SQL editor.** In the project dashboard, choose *SQL Editor* and start a new query.
3. **Paste and run the schema.** Paste the whole of `supabase/schema.sql` and press *Run*. It creates the two
   tables (`lebrev_evaluators`, `lebrev_ratings`), switches on row-level security with no policies, and adds the
   four functions the page calls (`lebrev_register_evaluator`, `lebrev_save_rating`, `lebrev_get_progress`,
   `lebrev_finish_evaluation`). It should finish with "Success. No rows returned". Running it again is harmless.
4. **Check `config.js`.** It holds the Project URL and the anon (publishable) key of that project.
5. **Commit and push.** GitHub Pages redeploys within a minute or two.

## Is it safe to publish the anon key?

Yes. The anon key is designed to be public: it is shipped to every visitor's browser anyway, and it only
identifies the project. What it can do is decided by the database. Here row-level security is on for both tables
with no policies, and the table privileges are revoked from `anon`, so the key cannot read or write any row
directly. The four `security definer` functions in `schema.sql` are the only door: they accept one reviewer's
code, check every input (code format, sheet name, item id, answer size, name and email length), and
`get_progress` returns only the rows of the code it is given. A code is 10 random characters (about 50 bits), so
codes cannot be guessed.

Never put the **service role** key (or a secret key) in this repository. It bypasses row-level security.

## What the database accepts

- Sheets: `key_mdd`, `key_t2d`, `key_ob` (the three answer keys), `case` (the case study), `second_mdd`,
  `second_ob`, `second_t2d` (the second reading of records; the diabetes set is accepted before it exists).
- Item ids: one of the letters K, C, R and two or three digits (`K01` ... `K50`, `C01` ... `C61`, `R01` ... `R40`).
- An answer is a JSON object of less than 64 KB.

## Checking that it works

Open the page, start as a test reviewer, save one abstract, and look at *Table Editor > lebrev_ratings* in the
dashboard: the row should be there. Delete the test rows afterwards, by code:
`delete from lebrev_ratings where code in ('...'); delete from lebrev_evaluators where code in ('...');`

## Good to know

- Free projects are paused after about a week without any requests. If the dot in the header stays on "Offline",
  open the dashboard and restore the project; answers waiting in the reviewers' browsers are sent automatically
  once it is back.
- The answer formats are listed in the main `README.md`. Every row also carries `elapsed_ms` (time on screen),
  `client_ts` (the browser's clock) and `app_version`.
