# History notes, one file for each PR

What each PR changed in the rules, after the list in `docs/history.md`. Every PR adds one new file here and never edits another PR's file, so PRs built side by side do not conflict.

- Name: `<date>-<short-name>.md`, for example `2027-01-01-faster-checks.md` (the date you write it). The files then sort by date.
- Inside: one line, like those in `docs/history.md`: what changed for her, the modules it lives in, and the check that covers it.
- To read them in order: `cat docs/history/2*.md`. To find a rule's PR: `grep -r "<word>" docs/history docs/history.md`.
