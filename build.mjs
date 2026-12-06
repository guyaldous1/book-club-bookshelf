// npm run build: books.yaml + covers/ + src/ → dist/ (index.html, app.js, styles.css, covers/)
// npm run check: validation only (`node build.mjs --check`)
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { COVERS_DIR, ROOT, coverFile, loadAndValidate, slug } from "./scripts/lib.mjs";

const { members, books } = loadAndValidate();
if (process.argv.includes("--check")) {
  console.log(`✔ books.yaml OK: ${books.length} books, ${members.length} members`);
  process.exit(0);
}

const DIST = `${ROOT}dist`;
const SITE_URL = (process.env.URL || "https://bookshelf.guyaldous.com").replace(/\/$/, ""); // Netlify sets URL; og:image must be absolute
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n) => n.toLocaleString("en-AU");
const stars = (r) => `★ ${r.toFixed(2)}`;

// ── Derive ───────────────────────────────────────────────────────────

const coverSrc = (b) => `covers/${coverFile(b)}`;
const goodreads = (b) => b.goodreads || `https://www.goodreads.com/search?q=${encodeURIComponent(`${b.title} ${b.author}`)}`;

const newestFirst = [...books].reverse(); // Current book is the newest Pick, so it's already first
const current = books.find((b) => b.current);
const total = books.length;

const picksBy = new Map(members.map((m) => [m, []]));
for (const b of books) picksBy.get(b.picked_by).push(b);
const leaderboard = [...picksBy]
  .map(([member, picks]) => {
    const paged = picks.filter((b) => b.pages);
    const pages = paged.reduce((t, b) => t + b.pages, 0);
    const rated = picks.filter((b) => b.rating);
    return {
      member, picks: picks.length, pages,
      avg: paged.length ? Math.round(pages / paged.length) : null,
      rating: rated.length ? rated.reduce((t, b) => t + b.rating, 0) / rated.length : null,
    };
  })
  .sort((a, b) => b.picks - a.picks || b.pages - a.pages || a.member.localeCompare(b.member));

const withPages = books.filter((b) => b.pages);
const withYear = books.filter((b) => b.published);
const withRating = books.filter((b) => b.rating);
const by = (key, dir) => (a, b) => dir * (a[key] - b[key]);
const stats = {
  longest: [...withPages].sort(by("pages", -1))[0],
  shortest: [...withPages].sort(by("pages", 1))[0],
  oldest: [...withYear].sort(by("published", 1))[0],
  newest: [...withYear].sort(by("published", -1))[0],
  highest: [...withRating].sort(by("rating", -1))[0],
  lowest: [...withRating].sort(by("rating", 1))[0],
  pages: withPages.reduce((t, b) => t + b.pages, 0),
};
stats.average = Math.round(stats.pages / withPages.length);
stats.picksPerMember = (total / members.length).toFixed(1); // every Member counts, including those yet to pick
stats.rating = withRating.length ? withRating.reduce((t, b) => t + b.rating, 0) / withRating.length : null;

// Data the sheet needs (newest-first order matches the grid)
const sheetData = newestFirst.map((b) => ({
  n: b.n, title: b.title, author: b.author, by: b.picked_by, pages: b.pages ?? null,
  year: b.published ?? null, rating: b.rating ?? null, gr: goodreads(b), cover: coverSrc(b), current: !!b.current,
}));

// ── Assets ───────────────────────────────────────────────────────────

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
cpSync(`${ROOT}src/styles.css`, `${DIST}/styles.css`);
cpSync(`${ROOT}src/app.js`, `${DIST}/app.js`);
cpSync(COVERS_DIR, `${DIST}/covers`, { recursive: true });

// ── Render ───────────────────────────────────────────────────────────

const ogImage = current || newestFirst[0];
const description = current ? `Now reading ${current.title}` : "Every book the club has read";

const totalsTiles = [
  [total, "books"],
  [num(stats.pages), "pages"],
  [num(stats.average), "avg pages"],
  stats.rating && [`★ ${stats.rating.toFixed(2)}`, "avg Goodreads rating"],
  [members.length, "chosen ones"],
  [stats.picksPerMember, "picks per chosen one"],
].filter(Boolean).map(([v, label]) => `<div><b>${v}</b><span>${label}</span></div>`).join("\n        ");

const heroBook = current ? `
    <div class="hero-book" aria-label="Reading now">
      <a class="hero-cover" href="${esc(goodreads(current))}" data-n="${current.n}">
        <img src="${coverSrc(current)}" alt="Cover of ${esc(current.title)}" width="220" height="330" fetchpriority="high">
      </a>
      <div class="hero-text">
        <p class="eyebrow">Reading now · #${current.n}</p>
        <h2>${esc(current.title)}</h2>
        <p class="hero-meta">${esc(current.author)} · picked by <strong>${esc(current.picked_by)}</strong></p>
        <a class="btn" href="${esc(goodreads(current))}" target="_blank" rel="noopener">Goodreads ↗</a>
      </div>
    </div>` : "";

const hero = `
  <section class="hero${current ? "" : " no-current"}">${heroBook}
    <div class="hero-stats" aria-label="Club totals">
      <div class="totals">
        ${totalsTiles}
      </div>
      <a class="more" href="#stats" data-view="stats">Leaderboard &amp; records →</a>
    </div>
  </section>`;

const chips = [`<a class="chip" href="#" data-member="" aria-pressed="true">All <small>${total}</small></a>`]
  .concat(leaderboard.filter((r) => r.picks).map((r) =>
    `<a class="chip" href="#${slug(r.member)}" data-member="${slug(r.member)}" aria-pressed="false">${esc(r.member)} <small>${r.picks}</small></a>`))
  .join("\n      ");

const shelf = newestFirst.map((b) => `
      <li class="book${b.current ? " is-current" : ""}" data-member="${slug(b.picked_by)}" data-n="${b.n}">
        <a class="cover" href="${esc(goodreads(b))}" data-n="${b.n}" aria-label="#${b.n}: ${esc(b.title)} by ${esc(b.author)}, picked by ${esc(b.picked_by)}">
          <img src="${coverSrc(b)}" alt="" width="200" height="300" loading="lazy" decoding="async">
          <span class="num" aria-hidden="true">#${b.n}</span>
        </a>
        <p class="title">${esc(b.title)}</p>
        <p class="who">${esc(b.picked_by)}<span class="sort-val"></span></p>
      </li>`).join("");

const bookLine = (b, extra) => `<strong>${esc(b.title)}</strong> <span>${extra} · ${esc(b.picked_by)}</span>`;
const statsHtml = `
    <section class="stats" id="stats" aria-labelledby="stats-title">
      <h2 id="stats-title" class="visually-hidden">Stats</h2>
      <div class="stats-grid">
        <div>
          <h3>Leaderboard</h3>
          <div class="table-wrap">
            <table class="leaderboard">
              <thead><tr><th scope="col" data-key="0">Chosen one</th><th scope="col" data-key="1" aria-sort="descending">Picks</th><th scope="col" data-key="2">Pages</th><th scope="col" data-key="3">Avg pages</th><th scope="col" data-key="4">Avg Goodreads rating</th></tr></thead>
              <tbody>${leaderboard.map((r) => `<tr><th scope="row" data-v="${esc(r.member)}">${r.picks ? `<a href="#${slug(r.member)}">${esc(r.member)}</a>` : esc(r.member)}</th><td data-label="Picks" data-v="${r.picks}">${r.picks}</td><td data-label="Pages" data-v="${r.pages}">${num(r.pages)}</td><td data-label="Avg pages" data-v="${r.avg ?? ""}">${r.avg ? num(r.avg) : "–"}</td><td data-label="Avg Goodreads rating" data-v="${r.rating ?? ""}">${r.rating ? `★ ${r.rating.toFixed(2)}` : "–"}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        </div>
        <div>
          <h3>Records</h3>
          <dl class="records">
            <dt>Longest</dt><dd>${bookLine(stats.longest, `${num(stats.longest.pages)} pp`)}</dd>
            <dt>Shortest</dt><dd>${bookLine(stats.shortest, `${num(stats.shortest.pages)} pp`)}</dd>
            <dt>Oldest</dt><dd>${bookLine(stats.oldest, stats.oldest.published)}</dd>
            <dt>Newest</dt><dd>${bookLine(stats.newest, stats.newest.published)}</dd>${stats.highest ? `
            <dt>Highest Goodreads rating</dt><dd>${bookLine(stats.highest, stars(stats.highest.rating))}</dd>
            <dt>Lowest Goodreads rating</dt><dd>${bookLine(stats.lowest, stars(stats.lowest.rating))}</dd>` : ""}
          </dl>
        </div>
      </div>
    </section>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Book Club Bookshelf</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#121110">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Book Club Bookshelf">
  <meta property="og:description" content="${esc(description)}">
  ${SITE_URL ? `<meta property="og:url" content="${SITE_URL}/">
  <meta property="og:image" content="${SITE_URL}/${coverSrc(ogImage)}">` : `<!-- og:url/og:image need the URL env var (set by Netlify) -->`}
  <meta name="twitter:card" content="summary">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>📚</text></svg>">
  <link rel="stylesheet" href="styles.css">
  <script>document.documentElement.classList.add("js"); document.documentElement.dataset.view = location.hash === "#stats" ? "stats" : "shelf"</script>
</head>
<body>
  <header class="top">
    <h1>Book Club Bookshelf</h1>
  </header>
${hero}
  <main>
    <nav class="tabs" aria-label="View">
      <a class="tab" href="#" data-view="shelf" aria-current="page">Shelf</a>
      <a class="tab" href="#stats" data-view="stats">Stats</a>
    </nav>
    <div class="shelf-view" id="shelf">
      <div class="toolbar">
        <button class="filter-btn" type="button" aria-haspopup="dialog" hidden>Filter &amp; sort <span class="filter-count" hidden></span></button>
        <nav class="chips" aria-label="Filter by chosen one">
          ${chips}
        </nav>
      </div>
      <div class="active-filters" hidden></div>
      <ul class="shelf">${shelf}
      </ul>
      <p class="empty" hidden>No books match. <button class="btn btn-quiet" type="button" data-clear="all">Clear filters</button></p>
    </div>
${statsHtml}
  </main>

  <dialog class="sheet" id="sheet" aria-label="Book details"></dialog>
  <dialog class="sheet filters" id="filters" aria-labelledby="filters-title"></dialog>

  <script id="books-data" type="application/json">${JSON.stringify(sheetData).replace(/</g, "\\u003c")}</script>
  <script src="app.js" defer></script>
</body>
</html>
`;

writeFileSync(`${DIST}/index.html`, html);
console.log(`✔ Built dist/: ${total} books, ${readdirSync(`${DIST}/covers`).length} covers${SITE_URL ? ` (${SITE_URL})` : ""}`);
