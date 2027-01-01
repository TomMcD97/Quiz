# Weekly question packs

Each week a new pack of questions is written, checked against everything already in the game, and added to
`index.html` as a `/* question pack N */` block. The audience is UK pub-quiz players, phones in hand, playing with friends.

## Steps (run from the repo root)

1. `python3 tools/questions/dump_bank.py` writes `tools/questions/existing.json` (every current question).
2. Write a candidate pack as JSON (format in `check_pack.py`). Read `existing.json` first to see what's covered.
3. `python3 tools/questions/check_pack.py candidate.json filtered.json` drops duplicates, rewordings and malformed items.
4. `python3 tools/questions/inject_pack.py filtered.json "short description"` adds it to the game (just before `xmasPickHTML`, after the Christmas and Film & TV banks, so `gk_xmas`, `*_ftv`, `sp_ftv` and `hl_ftv` keys work too).
5. Load the game once and check the console has no errors.
6. Commit on a branch named `questions-YYYY-MM-DD`. Don't merge to `main` (that deploys) until the owner says "push".

## What a good pack looks like (about 300–400 kept items)

- Roughly: 80 `gk_hard`, 80 `gk`, 40 `gk_pop`, 25 `est`, 15 `est_hard`, 20 pins across `pin`/`pin_pop`/`pin_hard`,
  10 `rank`, 5 `uniq`, 5 `mf`, 40 Higher or Lower items, and 3–4 Speed Round questions for each of 10 or so topics.
- The hard and medium pools matter most: medium games take a third of their questions from `*_hard`.
- Fresh angles beat obvious facts: the bank already has the famous capitals, flags, firsts and "who sang X" staples,
  so about half of anything obvious gets dropped as a duplicate.
- Every fact must be certain. Leave out anything contested, changing (current champions, records likely to fall,
  "most" claims that a single new result could change), or dependent on a definition (city vs metro population).
- Wrong options must be plausible but clearly wrong. One right answer only.
- Not too easy, not too hard: a decent pub quiz team should get about 60–70% of `gk`, 40–50% of `gk_hard`.
- UK spelling and a UK slant (football, TV, places), but plenty of world knowledge too.
- Topics to rotate through: music by decade, film, TV, sport, history, geography, science, nature, food and drink,
  literature, art, language, technology, games, the UK.

## The daily quiz's pre-written pools

`DAILY_FRESH2` ran from 24 Nov 2026 to 3 Jan 2027; `DAILY_FRESH3` (from `FRESH3_FROM`, 4 Jan 2027) has 30 days, so it runs out after 2 Feb 2027 and the daily falls back to the older bank. Each day takes one question from every category, so the shortest category sets the number of days. Add a `DAILY_FRESH4` with its own start date rather than appending to an older pool: appending reshuffles that pool and changes days already played.

## The daily quiz pool (from 2 January 2027)

`daily_world.py` is the daily quiz's own pool, written for players in any country. `daily_plan_days.py` puts it in day order so that no two questions in a day clash, and the result goes into `DAILY_FRESH3` in `index.html`. It covers 32 days, to 2 February 2027. After that it starts again from the first day, so add a new pool before then. Both scripts use working folders outside this repo, so change the paths first.
