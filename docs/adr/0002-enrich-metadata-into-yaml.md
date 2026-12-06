# Book metadata is looked up once and committed, not fetched at build

Covers, page counts, publish years and Goodreads links come from Open Library and Goodreads via `npm run enrich`. That command writes them into `books.yaml`, where they're reviewed and committed. The build itself makes no network calls. The services' top hits are often wrong (foreign editions, omnibuses, bad years), so a human needs to check them once and keep any corrections. Fetching at build time would silently undo those corrections, and a slow external API would break deploys.

## Considered Options

- **Fetch on every build:** rejected. Deploys could break or change for reasons outside the repo, and hand fixes would be lost.
- **Type everything by hand:** rejected as the default, but it is always allowed. Enrich never overwrites a value that is already set.
