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

// ── Derive ───────────────────────────────────────────────────────────

const coverSrc = (b) => `covers/${coverFile(b)}`;
const goodreads = (b) => b.goodreads || `https://www.goodreads.com/search?q=${encodeURIComponent(`${b.title} ${b.author}`)}`;

const newestFirst = [...books].reverse(); // Current book is the newest Pick, so it's already first
const current = books.find((b) => b.current);
const total = books.length;

const picksBy = new Map(members.map((m) => [m, []]));
for (const b of books) picksBy.get(b.picked_by).push(b);
const leaderboard = [...picksBy]
  .map(([member, picks]) => ({ member, picks: picks.length, pages: picks.reduce((t, b) => t + (b.pages || 0), 0) }))
  .sort((a, b) => b.picks - a.picks || b.pages - a.pages || a.member.localeCompare(b.member));

const withPages = books.filter((b) => b.pages);
const withYear = books.filter((b) => b.published);
const by = (key, dir) => (a, b) => dir * (a[key] - b[key]);
const stats = {
  longest: [...withPages].sort(by("pages", -1))[0],
  shortest: [...withPages].sort(by("pages", 1))[0],
  oldest: [...withYear].sort(by("published", 1))[0],
  newest: [...withYear].sort(by("published", -1))[0],
  pages: withPages.reduce((t, b) => t + b.pages, 0),
};
stats.average = Math.round(stats.pages / withPages.length);
stats.picksPerMember = (total / members.length).toFixed(1); // every Member counts, including those yet to pick

// Data the sheet needs (newest-first order matches the grid)
const sheetData = newestFirst.map((b) => ({
  n: b.n, title: b.title, author: b.author, by: b.picked_by, pages: b.pages ?? null,
  year: b.published ?? null, gr: goodreads(b), cover: coverSrc(b), current: !!b.current,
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

const hero = current ? `
  <section class="hero" aria-label="Reading now">
    <a class="hero-cover" href="${esc(goodreads(current))}" data-n="${current.n}">
      <img src="${coverSrc(current)}" alt="Cover of ${esc(current.title)}" width="220" height="330" fetchpriority="high">
    </a>
    <div class="hero-text">
      <p class="eyebrow">Reading now · #${current.n}</p>
      <h2>${esc(current.title)}</h2>
      <p class="hero-meta">${esc(current.author)} · picked by <strong>${esc(current.picked_by)}</strong></p>
      <a class="btn" href="${esc(goodreads(current))}" target="_blank" rel="noopener">Goodreads ↗</a>
    </div>
  </section>` : "";

const chips = [`<a class="chip" href="#" data-member="" aria-pressed="true">All <small>${total}</small></a>`]
  .concat(leaderboard.filter((r) => r.picks).map((r) =>
    `<a class="chip" href="#${slug(r.member)}" data-member="${slug(r.member)}" aria-pressed="false">${esc(r.member)} <small>${r.picks}</small></a>`))
  .join("\n      ");

const shelf = newestFirst.map((b) => `
      <li class="book${b.current ? " is-current" : ""}" data-member="${slug(b.picked_by)}">
        <a class="cover" href="${esc(goodreads(b))}" data-n="${b.n}" aria-label="${esc(b.title)} by ${esc(b.author)}, picked by ${esc(b.picked_by)}">
          <img src="${coverSrc(b)}" alt="" width="200" height="300" loading="lazy" decoding="async">
        </a>
        <p class="title">${esc(b.title)}</p>
        <p class="who">${esc(b.picked_by)}</p>
      </li>`).join("");

const bookLine = (b, extra) => `<strong>${esc(b.title)}</strong> <span>${extra} · ${esc(b.picked_by)}</span>`;
const statsHtml = `
  <section class="stats" id="stats" aria-labelledby="stats-title">
    <h2 id="stats-title">Stats</h2>
    <div class="totals">
      <div><b>${total}</b><span>books</span></div>
      <div><b>${num(stats.pages)}</b><span>pages</span></div>
      <div><b>${num(stats.average)}</b><span>avg pages</span></div>
      <div><b>${stats.picksPerMember}</b><span>picks per member</span></div>
    </div>
    <dl class="records">
      <dt>Longest</dt><dd>${bookLine(stats.longest, `${num(stats.longest.pages)} pp`)}</dd>
      <dt>Shortest</dt><dd>${bookLine(stats.shortest, `${num(stats.shortest.pages)} pp`)}</dd>
      <dt>Oldest</dt><dd>${bookLine(stats.oldest, stats.oldest.published)}</dd>
      <dt>Newest</dt><dd>${bookLine(stats.newest, stats.newest.published)}</dd>
    </dl>
    <table class="leaderboard">
      <thead><tr><th scope="col">Member</th><th scope="col">Picks</th><th scope="col">Pages</th></tr></thead>
      <tbody>${leaderboard.map((r) => `<tr><th scope="row">${esc(r.member)}</th><td>${r.picks}</td><td>${num(r.pages)}</td></tr>`).join("")}</tbody>
    </table>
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
  <script>document.documentElement.classList.add("js")</script>
</head>
<body>
  <header class="top">
    <h1>Book Club Bookshelf</h1>
    <a class="btn btn-ghost" href="#stats">Stats</a>
  </header>
${hero}
  <main>
    <nav class="chips" aria-label="Filter by member">
      ${chips}
    </nav>
    <ul class="shelf">${shelf}
    </ul>
  </main>
${statsHtml}

  <dialog class="sheet" id="sheet" aria-label="Book details"></dialog>
  <dialog class="sheet stats-sheet" id="stats-sheet" aria-labelledby="stats-title"></dialog>

  <script id="books-data" type="application/json">${JSON.stringify(sheetData).replace(/</g, "\\u003c")}</script>
  <script src="app.js" defer></script>
</body>
</html>
`;

writeFileSync(`${DIST}/index.html`, html);
console.log(`✔ Built dist/: ${total} books, ${readdirSync(`${DIST}/covers`).length} covers${SITE_URL ? ` (${SITE_URL})` : ""}`);
