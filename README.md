# Boys Bookshelf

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

Requires **Node 26** (pinned in `.nvmrc`; run `nvm use` if you use nvm).

### Available now

| Command | What it does |
|---|---|
| `npm run prototypes` | Serves the UI prototypes at http://localhost:3000. It also prints a **Network** URL that you can open on your phone, on the same Wi-Fi. |

Fallback with no npm: `python3 -m http.server 3000 -d prototypes`. Or just open `prototypes/index.html` directly in a browser.

### Planned (once the real site is built, see PLAN.md)

| Command | What it does |
|---|---|
| `npm install` | Installs the one build dependency (`yaml`) |
| `npm run dev` | Builds to `dist/`, serves it on http://localhost:3000 (plus a phone URL), and rebuilds when `books.yaml` or `src/` changes. Refresh the browser to see the change. |
| `npm run build` | Validates `books.yaml` and writes `index.html`, `app.js` and `styles.css` to `dist/`. Netlify runs this. |
| `npm run check` | Only validates `books.yaml`: required fields present, every picker listed in `members`, no duplicate titles, at most one `current`, every cover downloaded. Fast; run it before pushing. |
| `npm run enrich` | Looks up missing pages, year, ISBN and Goodreads URL for each book (Open Library + Goodreads), writes them into `books.yaml`, and downloads missing covers into `covers/`. It never overwrites values or files you've set. |
| `npm run preview` | Serves the last build from `dist/` without watching, to check exactly what Netlify will ship |
