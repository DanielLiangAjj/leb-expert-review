# Expert review

A static page on which clinicians from outside the project check what the living evidence base is measured
against. The evidence base is built automatically from the abstracts of randomized trials: for each abstract a
program writes down every result it states between two groups. This page holds four kinds of checks. Each
reviewer has one personal code, every answer is saved as soon as a screen is saved, and the parts can be done
over as many sittings as the reviewer likes, on any device. The page asks for the order it lists: the second reading and the comparison first, then the answer keys (a key
shows the findings of the same abstracts), then the case study.

Live: <https://danielliangajj.github.io/leb-expert-review/> (answers go to the Supabase project shared with the rating
sites, in the tables `lebrev_evaluators` and `lebrev_ratings`).

## The parts

| Part | What the reviewer judges | Items | Time on the page (an estimate) |
|---|---|---|---|
| Answer key, major depression | each row of the key: Yes, No or Cannot decide | 50 abstracts, 177 findings, 277 rows | about 2 h 15 min |
| Answer key, type 2 diabetes | the same | 50 abstracts, 201 findings, 301 rows | about 2 h 30 min |
| Answer key, obesity | the same | 50 abstracts, 268 findings, 368 rows | about 3 hours |
| Case study | does a trial meet the inclusion criteria of a Cochrane review that does not include it | 61 papers | about 2 hours |
| Second reading, major depression | is a record a correct reading of its abstract | 40 records | about 1 hour |
| Second reading, obesity | the same | 40 records | about 1 hour |
| Comparison of programs, major depression | the same, for records written down by more than one program | 96 records | about 2 h 30 min |
| Comparison of programs, obesity | the same | 96 records | about 2 h 30 min |

None of the times is measured. The answer keys are scaled from the figure of the reader study page (about three
hours for the 368 rows of the obesity key); the case study counts two minutes a paper and the second reading a
minute and a half a record (the comparison too). The time on screen of every item is stored with its answer.

### Check of an answer key

The screen and the wording of the answer-key part of the reader study page, for three keys. Fifty abstracts per
key in a fixed order that takes one of each period of publication in turn, so any number done from the start is
a balanced sample. Left: the abstract, with the sentences the key quotes underlined. Right: one row for the
trial (is it a randomized trial in humans, its arms, the number of participants), one row per finding of the
key (outcome, direction, the two arms, the statistical test as the abstract gives it, the markers "Headline
finding" and "Told arm by arm") and one row that says nothing is missing. On every row: **Yes**, **No** or
**Cannot decide**; a comment is required with No and with Cannot decide. The introduction explains the three
kinds of rows, what the key counts as a finding, the six rules behind the key, and an example.

### Case study judging

Three Cochrane reviews (semaglutide, liraglutide and tirzepatide for adults living with obesity; last search
17 December 2024) and 61 reports of trials of these drugs against placebo that the reviews neither include nor
list as excluded: 41 published before the last search and 20 after it. One screen per paper: title, journal,
year, registry number, a link to the paper's page at PubMed and the abstract on the left; on the right the
review it is judged against, the reviews' criteria, the trials the review includes, and the question "Does this
trial meet the inclusion criteria of the ... review?" with four answers: **Eligible**, **Not eligible**,
**Another report of a trial the review includes**, **Cannot decide**. A reason is required: with Not eligible a
ticked criterion (or a written reason), with the other answers a written line. Nothing the evidence base read
from a paper is shown or is in `data/case.json`. The criteria on the page are the project's summary of the
methods of the three reviews; the page says so and links each review.

### Second reading of records

A record is one result the program wrote down: a population, a first and a second group, an outcome, a
direction and the sentence it was read from. The project has judged every record on the abstracts of the answer
keys itself. Here a reviewer judges 40 records per area again, without that judgement: the abstract on the left
with the sentence underlined, the record on the right, and the question "Is this record a correct reading of
the abstract?" with **Correct**, **Not correct** or **Cannot decide**; a comment is required unless Correct.
The 40 are a mix of records the project judged in different ways, chosen and ordered by a fixed hash. The page
does not say which is which, and the file that does stays in the evidence base repository; it must not be
copied here, and this file does not describe the mix. Type 2 diabetes has no set yet; the database already
accepts its sheet.

### Comparison of programs

The screen, the three answers and the conventions of the second reading, for records that more than one
program wrote down from the abstracts of an answer key. A few records were changed on purpose, so that it can
be measured how often a wrong record is noticed; the introduction of the part says so. Nothing on the page, in
`data/compare.json` or in this repository says which program wrote a record, how many each wrote, or which
records were changed: the file that does stays in the evidence base repository and must not be copied here.
Only the first sentence a record quotes is shown. The answers go to the sheets of the second reading under the
item ids `R101` to `R196`, so the database needed no change. Type 2 diabetes has no set yet.

## Run it locally

```
cd leb-expert-review
python3 -m http.server 8794 --bind 127.0.0.1
```

Open <http://127.0.0.1:8794/>. `config.local.js` (git-ignored) holds empty values, and on any host other than
GitHub Pages its values replace those of `config.js`, also when they are empty. So a local copy runs in
**local-only mode**: everything works, answers stay in the browser's localStorage, a yellow banner says so, and
the home screen asks for the download of the answers as JSON. To test against the real project, put the two
values of `config.js` into `config.local.js`, or delete that file.

To start over as a tester, clear the site's storage in the browser (all keys start with `lebrev:`).

## Configure Supabase

One-time setup, in `supabase/README.md`: paste `supabase/schema.sql` into the SQL editor of the project and run
it. Every table and function carries the prefix `lebrev_`, so the project that serves the other rating sites is
reused without touching their tables. The anon key in `config.js` is public by design; the tables are closed to
it and the four functions in `schema.sql` are the only way in.

## Publish

The same way as the other sites: a public GitHub repository with Pages serving the main branch. The data files
hold the text of PubMed abstracts and the answer keys; the pages carry `noindex`. Before the first push, run the
schema, and check that `config.local.js` and anything under `results/` are not in the commit.

## Answer format

One answer per reviewer and item (`lebrev_ratings.answer`, jsonb), with `elapsed_ms` (time on screen, summed
over visits), `client_ts` (browser time, ISO) and `app_version` (`APP_VERSION` in `assets/views.js`; bump it
when a format changes). When the same item is saved twice, the copy with the later `client_ts` wins.

Sheets `key_mdd`, `key_t2d`, `key_ob`, items `K01` to `K50`:

```json
{"task": "key", "key": "mdd", "no": 7, "pmid": 12345678, "key_version": "2026-12-06", "changed": false,
 "rows": {"T":  {"a": "agree" | "disagree" | "unsure", "c": "comment"},
          "F1": {"a": "...", "c": "..."},
          "M":  {"a": "...", "c": "..."}}}
```

`T` is the trial row, `F1` ... the findings in the order of the key file, `M` the row for anything missing.
`agree` is Yes, `disagree` is No, `unsure` is Cannot decide. This is the format of the answer-key part of the
reader study page (there on sheet `survey`), so the same reader can be used.

Sheet `case`, items `C01` to `C61`:

```json
{"task": "case", "no": 3, "pmid": 12345678, "review": "semaglutide", "when": "before" | "after",
 "verdict": "eligible" | "not_eligible" | "other_report" | "unsure",
 "reasons": ["not_obesity", "not_adults", "short", "design", "surgery", "not_placebo", "other"],
 "comment": "...", "opened_paper": true, "version": "2026-12-06", "changed": false}
```

`reasons` is filled with `not_eligible` only. `opened_paper` is true when the reviewer followed the link to
PubMed.

Sheets `second_mdd`, `second_ob`, items `R01` to `R40` (second reading) and `R101` to `R196` (comparison of
programs, `"task": "compare"`, `no` 1 to 96):

```json
{"task": "second" | "compare", "set": "mdd", "no": 12, "choice": "correct" | "not_correct" | "unsure",
 "comment": "...", "version": "2026-12-06", "changed": false}
```

`version` is the version of the data file the item came from (`2026-12-10` for the comparison of programs since its
records were drawn again on that day, before any reviewer had registered).

## The data files

Written by `scripts/expert_review_site.py build <this folder>` of the evidence base repository; do not edit them
by hand. `python3 scripts/expert_review_site.py check <this folder>` reads them back, compares the counts with
the answer keys and the judging sheet, compares the obesity key with the file of the reader study page, and
looks for words that must not be on the page.

```
data/key_mdd.json, key_t2d.json, key_ob.json   the three answer keys (abstracts, rows, notes written with the key)
data/case.json                                 the 61 papers, the three reviews, their criteria and included trials
data/records.json                              2 sets of 40 records, each with its abstract
data/compare.json                              2 sets of 96 records, each with its abstract (a script of its own writes it; drawn again on 2026-12-10)
```

## Files

```
index.html, 404.html, config.js      page shell, deep-link redirect, Supabase settings (public)
assets/app.js                        entry: settings, data files, first screen
assets/views.js                      welcome (start or resume with a code), home with every part, top bar, download
assets/key.js                        check of an answer key
assets/case.js                       case study judging
assets/records.js                    second reading of records, and the comparison of programs
assets/storage.js, sync.js, api.js,  localStorage (answers, drafts, queue), save queue with retries,
  dom.js                             Supabase calls, element builder
assets/style.css
supabase/schema.sql, supabase/README.md
```
