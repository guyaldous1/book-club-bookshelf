# Cover images are downloaded once and committed to the repo

`npm run enrich` downloads each book's cover once, from Open Library, into `covers/`. The images are committed, deployed alongside the three page files, and served with a one-year cache header. Hotlinking from Open Library was measured at about 3 seconds per cover on first load, because of two redirects into archive.org zip files. The images were also only browser-cached for 3 hours, so the shelf filled in slowly on every return visit. Keeping covers in the repo also means a book's cover can't change or vanish without a commit.

## Considered Options

- **Hotlink from Open Library:** this was the original approach, and it kept the deploy to exactly three files. It was dropped because covers loaded too slowly.
- **Download covers during each build:** rejected. Builds would be slow and fail when Open Library is down, which conflicts with ADR 0002's offline builds.
