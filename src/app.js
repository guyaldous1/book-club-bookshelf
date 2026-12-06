// Book Club Bookshelf: progressive enhancement over the static page.
// Without JS: covers link to Goodreads, stats follow the shelf, filter chips do nothing.
// With JS: Shelf/Stats tabs, member chips + Filter & sort sheet (state in the URL hash),
// detail sheet with swipe, sortable leaderboard.

const books = JSON.parse(document.getElementById("books-data").textContent); // Book number order, newest first
const byN = new Map(books.map((b) => [b.n, b]));
const shelfEl = document.querySelector(".shelf");
const liByN = new Map([...shelfEl.children].map((li) => [Number(li.dataset.n), li]));
const chips = [...document.querySelectorAll(".chip")];
const members = new Set(chips.map((c) => c.dataset.member).filter(Boolean));
const memberNames = chips.filter((c) => c.dataset.member).map((c) => [c.dataset.member, c.firstChild.textContent.trim()]); // most picks first
const sheet = document.getElementById("sheet");
const filtersDlg = document.getElementById("filters");
const filterBtn = document.querySelector(".filter-btn");
const filterCount = filterBtn.querySelector(".filter-count");
const pillsEl = document.querySelector(".active-filters");
const emptyEl = document.querySelector(".empty");
const tabsNav = document.querySelector(".tabs");
const shelfTab = tabsNav.querySelector('[data-view="shelf"]');
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ── Bands and sorts (see PLAN.md: Filter & sort sheet) ────────────────

const FILTERS = [
  { key: "length", label: "Length", field: "pages", bands: [
    { id: "short", label: "Short", hint: "under 250 pp", test: (v) => v < 250 },
    { id: "medium", label: "Medium", hint: "250–449 pp", test: (v) => v >= 250 && v < 450 },
    { id: "long", label: "Long", hint: "450+ pp", test: (v) => v >= 450 },
  ] },
  { key: "rating", label: "Goodreads rating", field: "rating", bands: [
    { id: "4.2", label: "4.2+", test: (v) => v >= 4.2 },
    { id: "4.0", label: "4.0–4.2", test: (v) => v >= 4 && v < 4.2 },
    { id: "3.8", label: "3.8–4.0", test: (v) => v >= 3.8 && v < 4 },
    { id: "under-3.8", label: "Under 3.8", test: (v) => v < 3.8 },
  ] },
  { key: "era", label: "Era", hint: "first published", field: "year", bands: [
    { id: "pre-1980", label: "Pre-1980", test: (v) => v < 1980 },
    { id: "1980s-90s", label: "1980s–90s", test: (v) => v >= 1980 && v < 2000 },
    { id: "2000s", label: "2000s", test: (v) => v >= 2000 && v < 2010 },
    { id: "2010s", label: "2010s", test: (v) => v >= 2010 && v < 2020 },
    { id: "2020s", label: "2020s", test: (v) => v >= 2020 },
  ] },
];

const SORTS = [
  { id: "number", label: "Book number", field: "n" },
  { id: "rating", label: "Goodreads rating", field: "rating", show: (b) => `★ ${b.rating.toFixed(2)}` },
  { id: "pages", label: "Pages", field: "pages", show: (b) => `${b.pages.toLocaleString("en-AU")} pp` },
  { id: "year", label: "Published year", field: "year", show: (b) => String(b.year) },
];

// ── State ⇄ URL hash: #rob&length=long&sort=rating (defaults left out) ─

const DEFAULT = { member: "", length: "", rating: "", era: "", sort: "number", asc: false };
let state = { ...DEFAULT };

function parseHash() {
  const s = { ...DEFAULT };
  for (const part of decodeURIComponent(location.hash.slice(1)).toLowerCase().split("&")) {
    const [k, v = ""] = part.split("=");
    if (!part.includes("=")) { if (members.has(k)) s.member = k; continue; }
    const f = FILTERS.find((f) => f.key === k);
    if (f && f.bands.some((b) => b.id === v)) s[k] = v;
    if (k === "sort") {
      const [id, dir] = v.split("-");
      if (SORTS.some((x) => x.id === id)) { s.sort = id; s.asc = dir === "asc"; }
    }
  }
  return s;
}

function hashOf(s) {
  const parts = [];
  if (s.member) parts.push(s.member);
  for (const f of FILTERS) if (s[f.key]) parts.push(`${f.key}=${s[f.key]}`);
  if (s.sort !== DEFAULT.sort || s.asc) parts.push(`sort=${s.sort}${s.asc ? "-asc" : ""}`);
  return parts.length ? `#${parts.join("&")}` : location.pathname + location.search;
}

const activeFilters = (s = state) => FILTERS.filter((f) => s[f.key]).length + (s.member ? 1 : 0);

// Does book b pass every filter in s? (`skip` ignores one filter, for counting its options)
function matches(b, s, skip) {
  if (skip !== "member" && s.member && b.member !== s.member) return false;
  for (const f of FILTERS) {
    if (f.key === skip || !s[f.key]) continue;
    const v = b[f.field];
    if (v == null || !f.bands.find((x) => x.id === s[f.key]).test(v)) return false;
  }
  return true;
}
for (const b of books) b.member = liByN.get(b.n).dataset.member;

function sorted(list, s) {
  const { field } = SORTS.find((x) => x.id === s.sort);
  const sign = s.asc ? 1 : -1;
  return [...list].sort((a, b) => {
    const x = a[field], y = b[field];
    if (x == null || y == null) return (x == null) - (y == null) || b.n - a.n; // missing values last
    return sign * (x - y) || b.n - a.n; // ties: newest first
  });
}

// ── Apply state to the page ───────────────────────────────────────────

function render() {
  const sort = SORTS.find((x) => x.id === state.sort);
  const order = sorted(books, state);
  let shown = 0;
  for (const b of order) {
    const li = liByN.get(b.n);
    li.hidden = !matches(b, state);
    if (!li.hidden) shown++;
    li.querySelector(".sort-val").textContent = sort.show && b[sort.field] != null ? ` · ${sort.show(b)}` : "";
  }
  shelfEl.append(...order.map((b) => liByN.get(b.n)));
  emptyEl.hidden = shown > 0;

  // Member chips: live counts with the other filters applied
  // Dimmed chosen ones (0 matches) move to the end of the row, otherwise most picks first
  const memberCount = (m) => books.filter((b) => matches(b, { ...state, member: m })).length;
  for (const c of chips) {
    const n = memberCount(c.dataset.member);
    c.querySelector("small").textContent = n;
    c.classList.toggle("dim", n === 0 && c.dataset.member !== state.member);
    c.setAttribute("aria-pressed", String(c.dataset.member === state.member));
  }
  chipRow.append(...chips.filter((c) => !c.classList.contains("dim")), ...chips.filter((c) => c.classList.contains("dim")));

  const count = activeFilters();
  filterCount.hidden = !count;
  filterCount.textContent = count;

  // Removable pills for the active filters and a non-default sort
  const memberName = memberNames.find(([id]) => id === state.member)?.[1];
  const pills = (memberName ? [`<button type="button" class="pill" data-clear="member" aria-label="Remove filter Chosen one: ${esc(memberName)}">${esc(memberName)} <span aria-hidden="true">✕</span></button>`] : []).concat(FILTERS.filter((f) => state[f.key]).map((f) => {
    const band = f.bands.find((x) => x.id === state[f.key]);
    const label = f.key === "rating" ? `★ ${band.label}` : f.key === "length" ? `${band.label} (${band.hint})` : band.label;
    return `<button type="button" class="pill" data-clear="${f.key}" aria-label="Remove filter ${esc(f.label)}: ${esc(band.label)}">${esc(label)} <span aria-hidden="true">✕</span></button>`;
  }));
  if (state.sort !== DEFAULT.sort || state.asc)
    pills.push(`<button type="button" class="pill" data-clear="sort" aria-label="Reset sort">Sorted: ${esc(sort.label)} ${state.asc ? "↑" : "↓"} <span aria-hidden="true">✕</span></button>`);
  if (pills.length > 1) pills.push(`<button type="button" class="pill pill-quiet" data-clear="all">Clear all</button>`);
  pillsEl.innerHTML = pills.join("");
  pillsEl.hidden = !pills.length;

  shelfTab.setAttribute("href", hashOf(state) === location.pathname + location.search ? "#" : hashOf(state));
  if (filtersDlg.open) renderFilters();
}

// Change state from a control. Each change outside the sheet is one Back step;
// all changes made while the sheet is open share one step.
let sheetPushed = false;
function update(patch) {
  state = { ...state, ...patch };
  const url = hashOf(state);
  if (filtersDlg.open && sheetPushed) history.replaceState(null, "", url);
  else { history.pushState(null, "", url); if (filtersDlg.open) sheetPushed = true; }
  render();
}

function clear(what) {
  if (what === "all") update({ ...DEFAULT });
  else if (what === "sort") update({ sort: DEFAULT.sort, asc: false });
  else update({ [what]: "" });
}

// ── Routing: Shelf state in the hash, or #stats for the Stats tab ─────

function route() {
  const view = location.hash === "#stats" ? "stats" : "shelf";
  document.documentElement.dataset.view = view;
  for (const t of tabsNav.querySelectorAll(".tab")) t.setAttribute("aria-current", t.dataset.view === view ? "page" : "false");
  if (view === "shelf") { state = parseHash(); render(); }
}

// After switching view, bring the tabs back into view if the user had scrolled past them
function revealTabs() {
  if (tabsNav.getBoundingClientRect().top < 0) tabsNav.scrollIntoView({ block: "start" });
}

// Tabs and the hero's stats link: switch view without a native jump to #stats
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-view]");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  history.pushState(null, "", link.dataset.view === "stats" ? "#stats" : hashOf(state));
  route();
  revealTabs();
});

const chipRow = document.querySelector(".chips");
chipRow.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  e.preventDefault();
  if (chip.dataset.member === state.member) return;
  update({ member: chip.dataset.member });
  chip.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
});

// Desktop: a plain mouse wheel scrolls the chip row sideways (trackpads already scroll horizontally)
chipRow.addEventListener("wheel", (e) => {
  const canScroll = chipRow.scrollWidth > chipRow.clientWidth;
  if (!canScroll || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const atStart = chipRow.scrollLeft <= 0 && e.deltaY < 0;
  const atEnd = chipRow.scrollLeft + chipRow.clientWidth >= chipRow.scrollWidth - 1 && e.deltaY > 0;
  if (atStart || atEnd) return; // let the page scroll once the row hits an end
  e.preventDefault();
  chipRow.scrollLeft += e.deltaY;
}, { passive: false });

document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-clear]");
  if (c) clear(c.dataset.clear);
});

// Plain links (e.g. leaderboard names → #member) and Back/Forward
addEventListener("hashchange", () => { route(); revealTabs(); });
addEventListener("popstate", route);

// ── Filter & sort sheet ───────────────────────────────────────────────

filterBtn.hidden = false;
filterBtn.addEventListener("click", () => {
  sheetPushed = false;
  renderFilters();
  filtersDlg.showModal();
});

function renderFilters() {
  const focused = document.activeElement?.closest?.("#filters [data-opt]")?.dataset.opt;
  const opt = (id, pressed, label, extra = "", n) =>
    `<button type="button" class="opt${n === 0 ? " zero" : ""}" data-opt="${id}" aria-pressed="${pressed}">${label}${extra}${n == null ? "" : ` <small>${n}</small>`}</button>`;
  const countWith = (key, value) => books.filter((b) => matches(b, { ...state, [key]: value })).length;
  const shown = books.filter((b) => matches(b, state)).length;

  filtersDlg.innerHTML = `
    <div class="grabber"></div>
    <button class="sheet-close" aria-label="Close">×</button>
    <div class="filters-body">
      <h2 id="filters-title">Filter &amp; sort</h2>
      <h3>Sort by</h3>
      <div class="opts" role="group" aria-label="Sort by">
        ${SORTS.map((s) => opt(`sort:${s.id}`, s.id === state.sort, esc(s.label),
          s.id === state.sort ? ` <span class="dir" aria-label="${state.asc ? "ascending" : "descending"}">${state.asc ? "↑" : "↓"}</span>` : "")).join("")}
      </div>
      <p class="opts-note">${state.sort === "number" ? (state.asc ? "Oldest first (#1 first)" : "Newest first, the order we read them") : "Tap again to reverse"}</p>
      <h3>Chosen one</h3>
      <div class="opts" role="group" aria-label="Chosen one">
        ${opt("member:", !state.member, "Any", "", countWith("member", ""))}
        ${memberNames.map(([id, name]) => [id, name, countWith("member", id)])
          .sort((a, b) => (a[2] === 0 && a[0] !== state.member) - (b[2] === 0 && b[0] !== state.member)) // stable: dimmed ones last
          .map(([id, name, n]) => opt(`member:${id}`, state.member === id, esc(name), "", n)).join("")}
      </div>
      ${FILTERS.map((f) => `
      <h3>${esc(f.label)}${f.hint ? ` <span>${esc(f.hint)}</span>` : ""}</h3>
      <div class="opts" role="group" aria-label="${esc(f.label)}">
        ${opt(`${f.key}:`, !state[f.key], "Any", "", countWith(f.key, ""))}
        ${f.bands.map((b) => opt(`${f.key}:${b.id}`, state[f.key] === b.id, esc(b.label),
          b.hint ? ` <span class="hint">${esc(b.hint)}</span>` : "", countWith(f.key, b.id))).join("")}
      </div>`).join("")}
    </div>
    <div class="filters-foot">
      <button type="button" class="btn btn-quiet" data-clear="all" ${activeFilters() || state.sort !== "number" || state.asc ? "" : "disabled"}>Clear all</button>
      <button type="button" class="btn" data-done>Show ${shown} book${shown === 1 ? "" : "s"}</button>
    </div>`;
  if (focused) filtersDlg.querySelector(`[data-opt="${CSS.escape(focused)}"]`)?.focus();
}

filtersDlg.addEventListener("click", (e) => {
  const o = e.target.closest("[data-opt]");
  if (o) {
    const [key, value] = o.dataset.opt.split(":");
    if (key === "sort") update(value === state.sort ? { asc: !state.asc } : { sort: value, asc: false });
    else update({ [key]: value });
  }
  if (e.target.closest("[data-done]")) filtersDlg.close();
});
filtersDlg.addEventListener("close", () => {
  if (sheetPushed && shelfEl.getBoundingClientRect().top < 0) tabsNav.scrollIntoView({ block: "start" });
});

// ── Leaderboard: sort by any column (default: Picks, most first) ─────

const board = document.querySelector(".leaderboard");
const heads = [...board.querySelectorAll("thead th[data-key]")];
const body = board.tBodies[0];
const defaultOrder = [...body.rows]; // build order: Picks, then pages, then name, used for ties
for (const th of heads) {
  th.innerHTML = `<button type="button">${th.textContent}</button>`; // a real button only once JS can sort
  th.firstChild.addEventListener("click", () => {
    const key = Number(th.dataset.key);
    const text = key === 0;
    const dir = th.getAttribute("aria-sort") === "descending" ? "ascending"
      : th.getAttribute("aria-sort") === "ascending" ? "descending"
      : text ? "ascending" : "descending"; // names A→Z first, numbers biggest first
    for (const h of heads) h.removeAttribute("aria-sort");
    th.setAttribute("aria-sort", dir);
    const sign = dir === "ascending" ? 1 : -1;
    const val = (row) => row.cells[key].dataset.v;
    const rows = [...defaultOrder].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === "" || y === "") return (x === "") - (y === ""); // blanks ("–") always last
      return sign * (text ? x.localeCompare(y) : Number(x) - Number(y));
    });
    body.append(...rows);
  });
}

// ── Book detail sheet ─────────────────────────────────────────────────

let list = []; // books the sheet pages through: what's visible on the shelf, in shelf order
let index = 0;

function visibleBooks() {
  return [...shelfEl.children].filter((li) => !li.hidden).map((li) => byN.get(Number(li.dataset.n)));
}

function openBook(n) {
  list = visibleBooks();
  index = list.findIndex((b) => b.n === n);
  if (index < 0) { list = books; index = books.findIndex((b) => b.n === n); } // e.g. hero tapped while filtered
  renderBook();
  if (!sheet.open) sheet.showModal();
}

function renderBook(direction) {
  const b = list[index];
  sheet.innerHTML = `
    <div class="grabber"></div>
    <button class="sheet-close" aria-label="Close">×</button>
    <div class="detail${direction ? ` slide-${direction}` : ""}">
      <img src="${b.cover}" alt="Cover of ${esc(b.title)}">
      <div>
        <h2>${esc(b.title)}</h2>
        <p class="author">${esc(b.author)}</p>
        <dl>
          <dt>Picked by</dt><dd>${esc(b.by)}</dd>
          <dt>Book</dt><dd>#${b.n}${b.current ? " · reading now" : ""}</dd>
          ${b.pages ? `<dt>Pages</dt><dd>${b.pages.toLocaleString("en-AU")}</dd>` : ""}
          ${b.year ? `<dt>Published</dt><dd>${b.year}</dd>` : ""}
          ${b.rating ? `<dt>Goodreads rating</dt><dd>★ ${b.rating.toFixed(2)}</dd>` : ""}
        </dl>
        <a class="btn" href="${esc(b.gr)}" target="_blank" rel="noopener">Goodreads ↗</a>
      </div>
    </div>
    ${list.length > 1 ? `
    <div class="pager">
      <button data-step="-1" aria-label="Previous book" ${index === 0 ? "disabled" : ""}>‹</button>
      <span>${index + 1} of ${list.length}</span>
      <button data-step="1" aria-label="Next book" ${index === list.length - 1 ? "disabled" : ""}>›</button>
    </div>` : ""}`;
}

function step(d) {
  const next = index + d;
  if (next < 0 || next >= list.length) return;
  index = next;
  renderBook(d > 0 ? "next" : "prev");
}

document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-n]");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return; // let modified clicks open Goodreads
  e.preventDefault();
  openBook(Number(link.dataset.n));
});

sheet.addEventListener("click", (e) => {
  const s = e.target.closest("[data-step]");
  if (s) step(Number(s.dataset.step));
});

sheet.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});

// ── Sheet behaviour: close button, backdrop tap, swipe ────────────────

for (const dlg of [sheet, filtersDlg]) {
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg || e.target.closest(".sheet-close")) dlg.close(); // backdrop or ×
  });
  addSwipe(dlg, dlg === sheet ? step : null);
}

function addSwipe(dlg, onStep) {
  let x0, y0, axis;
  dlg.addEventListener("touchstart", (e) => {
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; axis = null;
  }, { passive: true });
  dlg.addEventListener("touchmove", (e) => {
    const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    axis ??= Math.abs(dx) > 8 || Math.abs(dy) > 8 ? (Math.abs(dx) > Math.abs(dy) ? "x" : "y") : null;
    // drag the sheet down only when it's scrolled to the top
    if (axis === "y" && dy > 0 && dlg.scrollTop <= 0) dlg.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  dlg.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    dlg.style.transform = "";
    if (axis === "x" && onStep && Math.abs(dx) > 50) onStep(dx < 0 ? 1 : -1); // swipe left = next
    else if (axis === "y" && dy > 90 && dlg.scrollTop <= 0) dlg.close();
  });
}

route();
