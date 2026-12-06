// Shared by build.mjs and scripts/enrich.mjs: load books.yaml, validate it, name cover files.
import { readFileSync, existsSync } from "node:fs";
import { LineCounter, parseDocument } from "yaml";

export const ROOT = new URL("..", import.meta.url).pathname;
export const DATA_FILE = `${ROOT}books.yaml`;
export const COVERS_DIR = `${ROOT}covers`;

// "Where's Wally? The Wonder Book" → "wheres-wally-the-wonder-book"
export const slug = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const coverFile = (book) => `${slug(book.title)}.jpg`;

/** Parse books.yaml keeping the Document (for enrich to write back) and line numbers (for errors). */
export function loadDocument() {
  const text = readFileSync(DATA_FILE, "utf8");
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter });
  if (doc.errors.length) fail(doc.errors.map((e) => `books.yaml: ${e.message}`));
  const lineOf = (node) => (node?.range ? lineCounter.linePos(node.range[0]).line : "?");
  return { doc, lineOf };
}

/**
 * Validate the club's data. Returns { members, books } as plain JS, books oldest first.
 * Collects every problem before failing, so one run shows them all.
 */
export function loadAndValidate({ requireCovers = true } = {}) {
  const { doc, lineOf } = loadDocument();
  const errors = [];
  const membersNode = doc.get("members");
  const booksNode = doc.get("books");
  if (!membersNode?.items?.length) errors.push("books.yaml: `members:` list is missing or empty");
  if (!booksNode?.items?.length) errors.push("books.yaml: `books:` list is missing or empty");
  if (errors.length) fail(errors);

  const members = membersNode.toJSON().map(String);
  const memberSet = new Set(members);
  const seenTitles = new Map();
  const books = [];

  booksNode.items.forEach((node, i) => {
    const b = node.toJSON();
    const at = `books.yaml:${lineOf(node)} (book #${i + 1}${b?.title ? ` "${b.title}"` : ""})`;
    for (const f of ["title", "author", "picked_by"]) if (!b?.[f]) errors.push(`${at}: missing \`${f}\``);
    if (b?.picked_by && !memberSet.has(b.picked_by))
      errors.push(`${at}: picked_by "${b.picked_by}" is not in \`members\` (typo, or add them to the list)`);
    if (b?.title) {
      const key = slug(b.title);
      if (seenTitles.has(key)) errors.push(`${at}: duplicate of book #${seenTitles.get(key)}; a book can only be a Pick once`);
      else seenTitles.set(key, i + 1);
    }
    if (b?.pages != null && !Number.isInteger(b.pages)) errors.push(`${at}: \`pages\` must be a whole number`);
    if (b?.published != null && !Number.isInteger(b.published)) errors.push(`${at}: \`published\` must be a year`);
    if (b?.rating != null && !(typeof b.rating === "number" && b.rating >= 0 && b.rating <= 5))
      errors.push(`${at}: \`rating\` must be a number from 0 to 5`);
    if (requireCovers && b?.title && !existsSync(`${COVERS_DIR}/${coverFile(b)}`))
      errors.push(`${at}: no cover at covers/${coverFile(b)}; run \`npm run enrich\``);
    books.push({ ...b, n: i + 1 });
  });

  const current = books.filter((b) => b.current);
  if (current.length > 1) errors.push(`books.yaml: ${current.length} books have \`current: true\` (${current.map((b) => `"${b.title}"`).join(", ")}); only one allowed`);

  if (errors.length) fail(errors);
  return { members, books };
}

function fail(errors) {
  console.error(`\n✖ books.yaml has ${errors.length} problem${errors.length > 1 ? "s" : ""}:\n`);
  for (const e of errors) console.error(`  • ${e}`);
  console.error("");
  process.exit(1);
}
