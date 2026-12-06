# Static three-file build, no framework

The site deploys as one `index.html`, one `app.js` and one `styles.css`, plus cover images (ADR 0005). The page files are rendered from `books.yaml` by a hand-written Node script. There is no framework, bundler or static-site generator. The site is one page of fewer than 100 books edited a few times a year, and the owner wants tooling simple enough to come back to after a year away. Every book is in the HTML, so the page works without JS; JS only adds the detail sheet, filters and views.

## Considered Options

- **Static site generator (Eleventy, Astro):** rejected. Too much tooling and config for one page.
- **Client-side rendering from JSON:** rejected. A blank page until the JS runs, and a fourth file.
