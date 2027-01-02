import "../../styles/pages/search.css";

function initSearchPage(): void {
  const results = document.querySelector<HTMLElement>("[data-aurora-search-results]");
  const empty = document.querySelector<HTMLElement>("[data-aurora-search-empty]");
  const clearBtn = document.querySelector<HTMLButtonElement>("[data-aurora-search-clear]");
  const input = document.querySelector<HTMLInputElement>("[data-aurora-search-input]");

  if (results && empty) {
    const hasItems = results.querySelectorAll("li").length > 0;
    empty.hidden = hasItems;
    if (!hasItems) results.hidden = true;
  }

  clearBtn?.addEventListener("click", () => {
    if (input) input.value = "";
    window.location.href = window.location.pathname;
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSearchPage, { once: true });
} else {
  initSearchPage();
}