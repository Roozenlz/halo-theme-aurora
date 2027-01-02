/**
 * Lightweight DOM table-of-contents builder.
 * Null-safe for #card-toc and #sticky-sidebar; never touches global Element.prototype.
 */
export function initTableOfContents(): void {
  const card = document.getElementById("card-toc");
  const target = document.querySelector<HTMLElement>("#aurora-toc-list");
  const article = document.querySelector<HTMLElement>(".halo-content, .post-content");

  if (!card || !target) return;

  const headings = article
    ? Array.from(article.querySelectorAll<HTMLHeadingElement>("h2, h3, h4")).filter(
        (h) => (h.textContent || "").trim().length > 0,
      )
    : [];

  if (headings.length === 0) {
    card.remove();
    return;
  }

  target.replaceChildren();
  const list = document.createElement("ol");
  const links: HTMLAnchorElement[] = [];

  headings.forEach((heading, index) => {
    if (!heading.id) {
      heading.id = `aurora-heading-${index + 1}`;
    }
    const li = document.createElement("li");
    if (heading.tagName === "H3") li.className = "ml-3";
    else if (heading.tagName === "H4") li.className = "ml-6";

    const a = document.createElement("a");
    a.href = `#${encodeURIComponent(heading.id)}`;
    a.textContent = (heading.textContent || "").trim();
    a.dataset.targetId = heading.id;
    a.addEventListener("click", (event) => {
      event.preventDefault();
      heading.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    li.appendChild(a);
    list.appendChild(li);
    links.push(a);
  });

  target.appendChild(list);

  if ("IntersectionObserver" in window) {
    const byId = new Map(links.map((l) => [l.dataset.targetId || "", l]));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          links.forEach((l) => l.classList.remove("is-active"));
          byId.get(entry.target.id)?.classList.add("is-active");
        }
      },
      { rootMargin: "-15% 0px -70% 0px" },
    );
    headings.forEach((h) => observer.observe(h));
  }

  // Make sticky sidebar positioning null-safe (only when the element exists).
  const stickySidebar = document.getElementById("sticky-sidebar");
  if (stickySidebar) {
    stickySidebar.style.position = "sticky";
    stickySidebar.style.top = "4.5rem";
  }
}