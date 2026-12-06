// Book Club Bookshelf: progressive enhancement over the static page.
// Without JS: covers link to Goodreads, stats show at the bottom, filter chips do nothing.
// With JS: Shelf/Stats tabs (#stats), member filter (#member), detail sheet with swipe.

const books = JSON.parse(document.getElementById("books-data").textContent); // newest first, same as the grid
const byN = new Map(books.map((b) => [b.n, b]));
const items = [...document.querySelectorAll(".book")];
const chips = [...document.querySelectorAll(".chip")];
const members = new Set(chips.map((c) => c.dataset.member).filter(Boolean));
const sheet = document.getElementById("sheet");
const tabsNav = document.querySelector(".tabs");
const shelfTab = tabsNav.querySelector('[data-view="shelf"]');
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let member = ""; // active member filter ("" = all)

// ── Routing: "" = Shelf, #<member> = filtered Shelf, #stats = Stats tab ──

function route() {
  const h = decodeURIComponent(location.hash.slice(1)).toLowerCase();
  const view = h === "stats" ? "stats" : "shelf";
  document.documentElement.dataset.view = view;
  for (const t of tabsNav.querySelectorAll(".tab")) t.setAttribute("aria-current", t.dataset.view === view ? "page" : "false");
  if (view === "shelf") setMember(members.has(h) ? h : "");
}

function setMember(m) {
  member = m;
  for (const c of chips) c.setAttribute("aria-pressed", String(c.dataset.member === m));
  for (const li of items) li.hidden = !!m && li.dataset.member !== m;
  shelfTab.setAttribute("href", m ? `#${m}` : "#"); // the Shelf tab returns to the last filter
}

const hashFor = (m) => (m ? `#${m}` : location.pathname + location.search);

// After switching view, bring the tabs back into view if the user had scrolled past them
function revealTabs() {
  if (tabsNav.getBoundingClientRect().top < 0) tabsNav.scrollIntoView({ block: "start" });
}

function go(url) {
  history.pushState(null, "", url);
  route();
  revealTabs();
}

// Tabs and the summary strip: switch view without a native jump to #stats
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-view]");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  go(link.dataset.view === "stats" ? "#stats" : hashFor(member));
});

document.querySelector(".chips").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  e.preventDefault();
  if (chip.dataset.member === member) return;
  history.pushState(null, "", hashFor(chip.dataset.member));
  route();
  chip.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
});

// Desktop: a plain mouse wheel scrolls the chip row sideways (trackpads already scroll horizontally)
const chipRow = document.querySelector(".chips");
chipRow.addEventListener("wheel", (e) => {
  const canScroll = chipRow.scrollWidth > chipRow.clientWidth;
  if (!canScroll || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const atStart = chipRow.scrollLeft <= 0 && e.deltaY < 0;
  const atEnd = chipRow.scrollLeft + chipRow.clientWidth >= chipRow.scrollWidth - 1 && e.deltaY > 0;
  if (atStart || atEnd) return; // let the page scroll once the row hits an end
  e.preventDefault();
  chipRow.scrollLeft += e.deltaY;
}, { passive: false });

// Plain links (e.g. leaderboard names → #member) and Back/Forward
addEventListener("hashchange", () => { route(); revealTabs(); });
addEventListener("popstate", route);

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

let list = []; // books the sheet pages through (what's visible on the shelf)
let index = 0;

function visibleBooks() {
  return items.filter((li) => !li.hidden).map((li) => byN.get(Number(li.querySelector(".cover").dataset.n)));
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
      <button data-step="-1" aria-label="Newer book" ${index === 0 ? "disabled" : ""}>‹</button>
      <span>${index + 1} of ${list.length}</span>
      <button data-step="1" aria-label="Older book" ${index === list.length - 1 ? "disabled" : ""}>›</button>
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

sheet.addEventListener("click", (e) => {
  if (e.target === sheet || e.target.closest(".sheet-close")) sheet.close(); // backdrop or ×
});
addSwipe(sheet, step);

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
    if (axis === "x" && onStep && Math.abs(dx) > 50) onStep(dx < 0 ? 1 : -1); // swipe left = older
    else if (axis === "y" && dy > 90 && dlg.scrollTop <= 0) dlg.close();
  });
}

route();
