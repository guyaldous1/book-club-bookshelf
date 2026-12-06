# Book Club Bookshelf

Every book our book club has read, on one page: cover, who picked it, and a link to Goodreads.

- **Data:** [`books.yaml`](books.yaml). This is the only file you need to touch to add a book.
- **Plan:** [`PLAN.md`](PLAN.md) · **Terms:** [`GLOSSARY.md`](GLOSSARY.md) · **Decisions:** [`docs/adr/`](docs/adr/)
- **Hosting:** Netlify, which builds and deploys on every push to `main`

## Adding a book

Add it to the **bottom** of `books.yaml`. The list runs oldest to newest.

```yaml
  - title: The Infinite and the Divine
    author: Robert Rath
    picked_by: Rob         # must be listed under `members:`
    current: true          # only on the book we're reading now (remove it from the previous one)
```

Then run `npm run enrich`. It fills in pages, year and the Goodreads link, and downloads the cover into `covers/`. Check the result, then commit `books.yaml` and `covers/` and push.

To use a different cover, save the image as `covers/<book-slug>.jpg`. Enrich never overwrites a file that's already there.

## Commands

Requires **Node 26** (pinned in `.nvmrc`). Run `nvm use` first, then `npm install` once.

| Command | What it does |
|---|---|
| `npm run dev` | Builds to `dist/` and serves it at http://localhost:3000. It rebuilds when `books.yaml`, `src/` or `covers/` change; refresh the browser to see it. |
| `npm run build` | Validates `books.yaml` and writes `index.html`, `app.js`, `styles.css` and `covers/` to `dist/`. Netlify runs this. |
| `npm run check` | Only validates `books.yaml`: required fields, every picker listed in `members`, no duplicate titles, at most one `current`, every cover present. |
| `npm run enrich` | Fills in missing pages, year, ISBN and Goodreads URL from Open Library and Goodreads, and downloads missing covers into `covers/`. It never overwrites values or files you've set. |
| `npm run preview` | Builds once and serves `dist/`, to see exactly what Netlify will ship |

## Deploying

Netlify builds on every push to `main`. The config is in `netlify.toml`, and there is no Netlify CLI. A broken `books.yaml` fails the build, so the live site never breaks.
