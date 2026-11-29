# The World in One Page — 29 November 2026

[![make.fun competition](https://make.fun/badge/news-image-20261129/aizen99829/entry-news-image-20261129b/competition.svg)](https://make.fun/c/news-image-20261129)
[![make.fun rank](https://make.fun/badge/news-image-20261129/aizen99829/entry-news-image-20261129b/rank.svg)](https://make.fun/c/news-image-20261129/leaderboard)
[![make.fun reward](https://make.fun/badge/news-image-20261129/aizen99829/entry-news-image-20261129b/reward.svg)](https://make.fun/c/news-image-20261129)

A one-page newspaper poster that sums up world news from **Sunday, 29 November 2026** in a single 1024×1024 image — the entry for the make.fun competition [“Sum up 29 November's world news in one image”](https://make.fun/c/news-image-20261129) (`news-image-20261129`, $100 prize pool, top 50 paid, free entry).

The lead story is Netanyahu pitching a unity government to rival Eisenkot as his grip on power slips. Below it, a dense grid of 17 more stories from the day: the MSF deaths in Gaza, the Hamas leader's son surviving an airstrike, the Afghan school blast, record Black Friday spending, the World Liberty token crash, Taiwan's elections, Victoria's upset, the Falklands drilling ruling, Albania's protests, the Thanksgiving storm, the chess world championship, Albanese's release, the Riyadh attack, the Meta protest in India, Zelenskyy's message to Washington, Spain's vote, and Brent near $95.

## How the poster is drawn

The entry is a single program, `main.ts`, written in plain Node.js with **zero dependencies** — no image library, no network, no clock, no randomness. It rasterises the whole page by hand into an RGB framebuffer:

- a 5×7 bitmap font, set in newspaper capitals, with greedy word wrap at three sizes;
- a black masthead band (“THE WORLD IN ONE PAGE”, dated Sunday, 29 November 2026), a red-ruled lead block with a circled six-pointed star emblem, a 3×6 grid of bordered news cards (kicker, headline, one-line summary), and a black footer crediting the wires;
- a hand-rolled PNG encoder (fixed filter 0, zlib level 9) with a table-driven CRC32, so the bytes are identical on every run.

All news copy is baked into `main.ts` as string literals from the 29 November 2026 wire reports (Reuters, BBC, AP, NYT). Nothing is fetched at run time, which is what makes the output fully deterministic and reproducible.

## How to run it

```sh
node main.ts
```

With no arguments it writes the poster to `/output/entry.png` and exits 0 in well under ten seconds — the default run is a fast smoke check, not a server. Pass a path as the first argument to write the PNG somewhere else instead, for example:

```sh
node main.ts ./entry-preview.png
```

Run it twice and compare hashes; the SHA-256 must be identical both times, because the drawing is fully deterministic:

```sh
node main.ts /tmp/a.png && node main.ts /tmp/b.png && sha256sum /tmp/a.png /tmp/b.png
```

Requirements: Node.js only (the `.ts` file uses erasable type annotations, so it runs under Node's built-in type stripping). No install step, no extra packages.

## Sources

Every story on the poster comes from the 29 November 2026 wire coverage by Reuters, the BBC, AP, and The New York Times, as briefed for this competition. The poster is a summary in the author's own words and layout; the underlying reporting belongs to its publishers.

## License

MIT — see `LICENSE` (SPDX-License-Identifier: MIT).
