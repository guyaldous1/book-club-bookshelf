# Book Club Bookshelf — Plan

A single static page that shows every book the club has read, newest first: cover, title, who picked it, and a link to Goodreads. The design is dark, simple and clean, and works well with touch.

- **Language:** [GLOSSARY.md](GLOSSARY.md). Use these terms in code, copy and conversation: Chosen One, Pick, Book number, Current book, Shelf, Hero, Chosen One filter, Superlative.
- **Why things are the way they are:** [docs/adr/](docs/adr/)
- **Status:** built. Deploying to Netlify at bookshelf.guyaldous.com.

---

## Constraints

- **Deploy output:** `index.html`, `app.js` and `styles.css`, plus a `covers/` folder of images ([ADR 0001](docs/adr/0001-static-three-file-build-no-framework.md), [ADR 0005](docs/adr/0005-covers-downloaded-and-committed.md)).
- **Data:** lives in `books.yaml` and is rendered into static HTML at build time. The page works before JS loads; JS only adds interaction.
- **Deploy:** Netlify deploys from GitHub on every push to **`main`**, at **bookshelf.guyaldous.com**. No Netlify CLI.
- **Tooling:** no framework, no bundler. Node 26 LTS.
- **Editing:** only the owner edits `books.yaml`, from a terminal.

## Stack

| Concern | Choice |
|---|---|
| Runtime | Node 26 LTS (`.nvmrc`, `NODE_VERSION=26` on Netlify) |
| YAML | [`yaml`](https://eemeli.org/yaml/) (eemeli). Its document API lets enrich write values back **while keeping comments** |
| Templating | JS template literals in `build.mjs` |
| Detail sheet | Native `<dialog>` with hand-written swipe gestures, no library |
| Dev server | `scripts/serve.mjs`, a small static server with no dependencies. It watches for changes and rebuilds. |
| Deploy | `netlify.toml`: `command = "npm run build"`, `publish = "dist"` |
| CI | Netlify only. A broken `books.yaml` fails the build, so nothing deploys. Pull requests get deploy previews. No GitHub Actions. |

**Runtime dependencies shipped to visitors: 0.** Dev dependencies: `yaml` only.

### Repo layout

```
books.yaml            # members + books; the only file that changes when the club reads something
covers/               # one image per Pick, downloaded by enrich, committed
build.mjs             # validate → derive → render HTML (template literals) → dist/
scripts/lib.mjs       # load + validate books.yaml (shared by build and enrich)
scripts/enrich.mjs    # fill missing metadata + download covers
scripts/serve.mjs     # local dev server
src/app.js · src/styles.css
dist/                 # build output (git-ignored)
netlify.toml · .nvmrc · package.json
GLOSSARY.md · docs/adr/
```

## Data (`books.yaml`)

```yaml
members:            # everyone who has ever been in the Club; flat list, no status
  - Aaron
  - Rob

books:              # oldest first; append new Picks at the bottom (ADR 0004)
  - title: The Infinite and the Divine   # required
    author: Robert Rath                  # required
    picked_by: Rob                       # required, must be in members
    current: true                        # optional, at most one
    # ↓ filled in by `npm run enrich`; hand edits win
    pages: 377
    published: 2020
    isbn: "9781789991642"
    cover_id: 12728043                   # Open Library cover id…
    cover: https://…                     # …or any image URL (overrides cover_id)
    goodreads: "https://www.goodreads.com/book/show/…"
    rating: 4.41                         # Goodreads average when enriched (snapshot; delete to refresh)
```

There are no read dates for now ([ADR 0004](docs/adr/0004-file-order-is-reading-order.md)). The Book number is the book's position in the file.

### Validation (`npm run check`, also run by `build`). Any error fails the build.

- Every book has `title`, `author` and `picked_by`.
- Every `picked_by` is listed in `members`.
- No two books share a title, because a book can only be a Pick once.
- At most one book is `current: true`.
- Every book has a cover file in `covers/`. If not, the error message says to run `npm run enrich`.

### Enrich (`npm run enrich`), run by hand ([ADR 0002](docs/adr/0002-enrich-metadata-into-yaml.md))

1. For each book missing data, search Open Library by title + author, preferring English-language ISBNs (`978-0`/`978-1`).
2. Resolve the canonical Goodreads URL by following the `goodreads.com/book/isbn/{isbn}` redirect.
3. Read the Goodreads average rating from the book page's structured data (`aggregateRating`).
4. Write the missing fields back into `books.yaml`. Existing values are never overwritten.
5. **Download covers** into `covers/<slug>.jpg`, from `cover` or else from Open Library at size L, used as-is. Any file already in `covers/` is never overwritten, so you can drop in your own image.
6. Print what changed and what it couldn't find.

Requests go one at a time with a generic User-Agent. Google Books is not used, because it rate-limits anonymous requests.

## Page

Dark theme, taken from prototype C. Face-out cover grid, taken from prototype B. **No skeuomorphism:** no wooden planks or shelves.

1. **Header:** "Book Club Bookshelf". No tagline.
2. **Hero:** split about 60/40.
   - **Left: the Current book**, if there is one. Big cover, "Reading now · #42", title, author, picked by, Goodreads button.
   - **Right: club totals tiles.** Books, pages, average pages, average Goodreads rating, Chosen Ones, picks per Chosen One, plus a "Leaderboard & records →" link to the Stats tab. With no Current book, the tiles fill the width.
3. **Tabs: Shelf | Stats.** The Shelf tab returns to the last Chosen One filter. Without JS, Stats simply follows the Shelf on the page.
4. **Shelf toolbar:** a **Filter & sort** button (showing how many filters are on), then the Chosen One filter: a row of chips that scrolls sideways, "All 42" then each Chosen One, most picks first. Tapping a chip filters the Shelf.
   - Chip counts are live: they count the books you'd see with the other filters applied. Chosen Ones with 0 matches are dimmed but stay tappable.
   - Under the toolbar, active filters show as removable pills, plus the sort if it isn't the default.
5. **Filter & sort sheet:** the same sheet style as the detail sheet (bottom sheet on phones, panel on desktop). One choice per row, each band with its live count:
   - **Sort by:** Book number (default, newest first), Goodreads rating (highest first), Pages (longest first), Published year (newest first). Tapping the active sort reverses it.
   - **Chosen one:** Any, then each Chosen One, most picks first. The same choice as the chips (they stay in sync); it counts towards the button's filter count, and Clear all resets it.
   - **Length:** Any · Short (under 250 pp) · Medium (250–449) · Long (450+).
   - **Goodreads rating:** Any · 4.2+ · 4.0–4.2 · 3.8–4.0 · under 3.8.
   - **Era** (first published): Any · pre-1980 · 1980s–90s · 2000s · 2010s · 2020s.
   - Changes apply live behind the sheet. Footer: "Clear all" and "Show N books" (closes the sheet).
   - Books with no value for a filter (e.g. no page count) only appear under "Any".
6. **URL:** the member, filters and sort live in the hash, so a view can be shared and survives refresh, e.g. `/#rob&length=long&sort=rating`. Defaults are left out, so `/#rob` still works. Each change made outside the sheet is one Back step; changes made inside the sheet count as one step when it closes.
7. **Shelf:** a grid of every Pick, in Book number order (newest first) by default. The Current book appears here too, as the first cover, so the Shelf is a complete record even when filtered. Each cover has a small **#41** Book number badge in its top-left corner. Under each cover: the title (two lines, truncated) and the picker's name. While sorted by rating, pages or year, that value is added after the name ("Aaron · ★ 4.14"). With no matches: "No books match" and a Clear filters button.
8. **Detail sheet:** opened by tapping a cover. A bottom sheet on mobile, a modal on desktop. It shows a big cover, title, author, picked by, #number, pages, published year, Goodreads rating and a Goodreads button.
   - **Swipe left/right** moves to the next or previous book, within the books currently shown, in their current order (it respects every filter and the sort).
   - Swipe down, Esc or tapping the backdrop closes it.
9. **Stats tab** (URL hash `/#stats`), a full-width view, not a modal. It shows:
   - **Chosen One leaderboard:** Picks, total pages, average pages and average Goodreads rating per Chosen One. Sorted by Picks by default; tap any column heading to sort by it (tap again to reverse). Names link to that Chosen One's Shelf. On phones each Chosen One is a card and the headings become a row of sort buttons. Records sit above the leaderboard when the two are stacked.
   - **Longest and shortest Pick:** currently *Battlefield Earth*, 1,027 pp, and *Where's Wally? The Wonder Book*, 32 pp.
   - **Oldest and newest book** by first-published year: currently *The Code of the Woosters*, 1938, and *The Missing Mother*, 2026.
   - **Highest and lowest rated Pick** on Goodreads.
10. **Link preview card:** `og:title`, an `og:description` of "Now reading *The Infinite and the Divine*" (or "Every book the club has read" when there's no Current book), and `og:image` set to the Current book's cover (or the newest cover if there's no Current book). These need an absolute URL, which comes from Netlify's `URL` environment variable.

The Current book counts everywhere (Book number, member counts, stats) from the moment it is chosen.

### Touch and accessibility
- Tap targets are at least 44px. Nothing depends on hover.
- Respects `prefers-reduced-motion`.
- The grid uses real `<button>`s with labels. The sheet uses `<dialog>`, so the browser handles focus.
- Images use `loading="lazy"` with a fixed width and height, so the layout doesn't shift as covers load.

## Planned enhancements

### Read dates (when we have the data)

Waiting on the Club's records of when each Pick was read. Until then, file order is the reading order ([ADR 0004](docs/adr/0004-file-order-is-reading-order.md)).

- **Data:** an optional `read: 2024-03` (year-month) on each book in `books.yaml`, typed by hand; enrich can't find it. Partial data is fine: books without it just show no date.
- **Validation:** dates must not go backwards in file order, because file order stays the source of the Book number.
- **Shelf:** the month read in the detail sheet ("Read March 2024"), and a **Year read** filter in the Filter & sort sheet, with live counts like the other Bands.
- **Stats:** books per year, pages per year, and the longest gap between books.
- **Maybe:** a year divider on the Shelf when sorted by Book number ("2024 · 6 books"). Revisit ADR 0004 once dates are in.

## Out of scope (for now)

- Read dates: see [Planned enhancements](#read-dates-when-we-have-the-data).
- A by-member View. Dropped; the Chosen One filter does that job.
- Search, the Club's own ratings or verdicts, attendees. (Goodreads ratings are in.)
- Filtering by author or by more than one Band of a kind.
- A light theme.
- A GitHub Action for enrich. Only needed if other people start editing `books.yaml`.

## Build order (once confirmed)

1. `package.json` scripts, `netlify.toml`, `.nvmrc` (already there).
2. `scripts/enrich.mjs`, then run it to download all 42 covers and commit them.
3. `build.mjs`: validation, data the page needs, and HTML rendering.
4. `src/styles.css` and `src/app.js`: Chosen One filter and hash, sheet and swipe, stats panel.
5. Test on a phone (via a Netlify deploy preview).
6. Create the GitHub repo (`main`), connect it to Netlify, push.
7. Delete `prototypes/` (done).
