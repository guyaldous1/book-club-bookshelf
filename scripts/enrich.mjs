// npm run enrich: fill missing book metadata (incl. Goodreads rating) from Open Library + Goodreads into books.yaml,
// and download any missing covers into covers/. Never overwrites a value or file that exists.
// See docs/adr/0002 and 0005.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { COVERS_DIR, DATA_FILE, coverFile, loadAndValidate, loadDocument } from "./lib.mjs";

const UA = { "User-Agent": "boys-bookshelf-enrich/1.0" };
const ENGLISH_ISBN = /^97[89][01]\d{9}$/; // 978-0 / 978-1 groups are English-language

// Validate names/duplicates first (covers not required yet: that's what we're about to fetch)
loadAndValidate({ requireCovers: false });
const { doc } = loadDocument();
const books = doc.get("books").items;
mkdirSync(COVERS_DIR, { recursive: true });

const changed = [];
const problems = [];

for (const node of books) {
  const get = (k) => node.get(k);
  const title = get("title");
  const author = get("author");
  const added = [];
  const fill = (k, v) => {
    if (v == null || get(k) != null) return;
    node.set(k, v);
    added.push(k);
  };

  // 1. Metadata from Open Library (only if something is missing)
  const needsMeta = ["pages", "published", "isbn"].some((k) => get(k) == null) || (get("cover_id") == null && get("cover") == null);
  if (needsMeta) {
    const q = new URLSearchParams({ title, author, limit: "1", fields: "number_of_pages_median,first_publish_year,isbn,cover_i" });
    const d = (await getJSON(`https://openlibrary.org/search.json?${q}`))?.docs?.[0];
    if (!d) problems.push(`"${title}": not found on Open Library; add pages/published/isbn/cover by hand`);
    else {
      fill("pages", d.number_of_pages_median);
      fill("published", d.first_publish_year);
      if (get("cover") == null) fill("cover_id", d.cover_i);
      // Prefer an English ISBN that Goodreads recognises
      const isbns = (d.isbn || []).filter((x) => ENGLISH_ISBN.test(x));
      if (get("isbn") == null) {
        for (const isbn of isbns.slice(0, 6)) {
          if (await goodreadsFor(isbn)) { fill("isbn", isbn); break; }
        }
        fill("isbn", isbns[0]);
      }
    }
  }

  // 2. Canonical Goodreads URL from the ISBN redirect
  if (get("goodreads") == null && get("isbn")) fill("goodreads", await goodreadsFor(get("isbn")));
  if (get("goodreads") == null) problems.push(`"${title}": no Goodreads link; the site will link to a Goodreads search instead`);

  // 3. Goodreads average rating (a snapshot; delete the value to refresh it)
  if (get("rating") == null && get("goodreads")) {
    fill("rating", await goodreadsRating(get("goodreads")));
    if (get("rating") == null) problems.push(`"${title}": couldn't read a Goodreads rating; add \`rating: 4.12\` by hand`);
  }

  // 4. Cover file
  const file = `${COVERS_DIR}/${coverFile({ title })}`;
  if (!existsSync(file)) {
    const url = get("cover") || (get("cover_id") && `https://covers.openlibrary.org/b/id/${get("cover_id")}-L.jpg`) ||
      (get("isbn") && `https://covers.openlibrary.org/b/isbn/${get("isbn")}-L.jpg?default=false`);
    const img = url && (await getImage(url));
    if (img) { writeFileSync(file, img); added.push(`covers/${coverFile({ title })}`); }
    else problems.push(`"${title}": no cover found; save one as covers/${coverFile({ title })} or add \`cover: <url>\``);
  }

  if (added.length) changed.push(`"${title}": ${added.join(", ")}`);
}

writeFileSync(DATA_FILE, doc.toString({ lineWidth: 0 }));

console.log(changed.length ? `\n✔ Added:\n${changed.map((c) => `  • ${c}`).join("\n")}` : "\n✔ Nothing missing.");
if (problems.length) console.log(`\n⚠ Needs a human:\n${problems.map((p) => `  • ${p}`).join("\n")}`);
console.log("\nCheck the values (lookups can pick the wrong edition), then commit books.yaml and covers/.\n");

// ── helpers ──────────────────────────────────────────────────────────

async function getJSON(url) {
  try { const r = await fetch(url, { headers: UA }); return r.ok ? r.json() : null; } catch { return null; }
}

async function goodreadsFor(isbn) {
  try {
    const r = await fetch(`https://www.goodreads.com/book/isbn/${isbn}`, { headers: UA, redirect: "manual" });
    const loc = r.headers.get("location");
    return loc?.includes("/book/show/") ? loc.split("?")[0] : null;
  } catch { return null; }
}

// Goodreads book pages carry schema.org JSON-LD: "aggregateRating":{"ratingValue":4.35,…}
async function goodreadsRating(url) {
  try {
    const r = await fetch(url, { headers: UA });
    if (!r.ok) return null;
    const m = (await r.text()).match(/"aggregateRating":\{[^}]*"ratingValue":([\d.]+)/);
    return m ? Math.round(Number(m[1]) * 100) / 100 : null;
  } catch { return null; }
}

async function getImage(url) {
  try {
    const r = await fetch(url, { headers: UA });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > 1000 ? buf : null; // Open Library serves a 1x1 placeholder for missing covers
  } catch { return null; }
}
