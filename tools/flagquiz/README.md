# Flag Quiz assets

`fq/` holds what the Daily Flag Quiz loads: `fq.json` (country names, regions, lookalike groups, outline paths, and which picture is which) and one `.webp` per flag or doctored flag. Picture names are hashes, so the file name doesn't give the answer away.

To rebuild (needs TeX Live with the `worldflags` package, `pdftocairo`, Pillow and numpy, plus the world outlines in `/home/claude/ctry/world.json`):

1. `cd` into an empty scratch folder and run `python3 render.py` to draw every flag in `pool.py` to `../png/`.
2. Run `python3 build.py` to write `fq/`.

Changing `pool.py` changes which countries come up and in what order, so do it before a day goes live, not after people have played it.

`fixes.py` then replaces the flags the package gets wrong: it draws some countries' government flag (with a badge) instead of the one people know, and two are out of date. Run it after `build.py`, and raise the number in `fqSrc` in `index.html` so phones fetch the new pictures.
