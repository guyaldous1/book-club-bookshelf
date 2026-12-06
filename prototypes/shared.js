// Shared by all prototypes: URL helpers + detail sheet with swipe-to-dismiss.
const coverUrl = (b, size = "M") =>
  b.cover || (b.cover_id && `https://covers.openlibrary.org/b/id/${b.cover_id}-${size}.jpg`) ||
  (b.isbn && `https://covers.openlibrary.org/b/isbn/${b.isbn}-${size}.jpg?default=false`) || null;
const goodreadsUrl = (b) => b.goodreads || `https://www.goodreads.com/search?q=${encodeURIComponent(`${b.title} ${b.author || ""}`)}`;
// Typographic stand-in when there's no cover image (or it fails to load)
const fallbackCover = (b) => `<div class="nocover"><b>${b.title}</b><span>${b.author || ""}</span></div>`;
const coverHtml = (b, size = "M", attrs = "") => {
  const u = coverUrl(b, size);
  return u ? `<img src="${u}" alt="" ${attrs} onerror="this.outerHTML=fallbackCover(BOOKS.find(x=>x.n==${b.n}))">` : fallbackCover(b);
};

function openSheet(b) {
  let d = document.querySelector("dialog.sheet");
  if (!d) {
    d = document.createElement("dialog");
    d.className = "sheet";
    document.body.append(d);
    // tap backdrop to close
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    // swipe down to close (mobile)
    let y0 = null;
    d.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    d.addEventListener("touchmove", (e) => {
      const dy = e.touches[0].clientY - y0;
      if (y0 != null && dy > 0 && d.scrollTop === 0) d.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    d.addEventListener("touchend", (e) => {
      const dy = e.changedTouches[0].clientY - y0;
      d.style.transform = "";
      if (dy > 90) d.close();
      y0 = null;
    });
  }
  d.innerHTML = `
    <div class="grabber"></div>
    <button class="sheet-close" aria-label="Close" onclick="this.closest('dialog').close()">×</button>
    <div class="sheet-body">
      ${coverHtml(b, "L")}
      <div>
        <h2>${b.title}</h2>
        <p class="author">${b.author || "Author unknown"}</p>
        <dl>
          <dt>Picked by</dt><dd>${b.picked_by}</dd>
          <dt>Book</dt><dd>#${b.n}${b.current ? " · reading now" : ""}</dd>
          ${b.pages ? `<dt>Pages</dt><dd>${b.pages}</dd>` : ""}
          ${b.published ? `<dt>Published</dt><dd>${b.published}</dd>` : ""}
        </dl>
        <a class="btn-gr" href="${goodreadsUrl(b)}" target="_blank" rel="noopener">Goodreads ↗</a>
      </div>
    </div>`;
  d.showModal();
}

document.write(`<nav class="proto-nav"><a href="a-spines.html">A</a><a href="b-face-out.html">B</a><a href="c-swipe-shelves.html">C</a><a href="index.html">all</a></nav>`);
