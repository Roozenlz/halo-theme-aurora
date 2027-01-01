declare global {
  interface Window {
    SearchWidget?: {
      open?: () => void;
    };
  }
}

function isSearchWidgetAvailable(): boolean {
  return typeof window.SearchWidget?.open === "function";
}

function openSearch(): boolean {
  const widget = window.SearchWidget;
  if (!widget || typeof widget.open !== "function") return false;
  widget.open();
  return true;
}

export function initNavigation(): void {
  const fab = document.querySelector<HTMLElement>("[data-aurora-fab]");
  const percentEl = document.querySelector<HTMLElement>("[data-aurora-scroll-percent]");

  const updateScrollProgress = () => {
    const doc = document.documentElement;
    const scrollable = Math.max(doc.scrollHeight - window.innerHeight, 1);
    const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
    if (percentEl) percentEl.textContent = `${Math.round(ratio * 100)}%`;
    document.querySelectorAll<HTMLElement>("[data-aurora-back-top]").forEach((btn) => {
      btn.style.opacity = window.scrollY > 240 ? "1" : "0.55";
    });
  };

  window.addEventListener("scroll", updateScrollProgress, { passive: true });
  updateScrollProgress();

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const searchBtn = target.closest<HTMLElement>("[data-aurora-search]");
    if (searchBtn) {
      event.preventDefault();
      if (!openSearch()) {
        window.location.href = searchBtn.dataset.searchFallback || "/search";
      }
      return;
    }

    const topBtn = target.closest<HTMLElement>("[data-aurora-back-top]");
    if (topBtn) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const fabToggle = target.closest<HTMLElement>("[data-aurora-fab-toggle]");
    if (fabToggle) {
      event.preventDefault();
      const open = fab?.classList.toggle("is-open") ?? false;
      fabToggle.setAttribute("aria-expanded", String(open));
      return;
    }

    const mobileToggle = target.closest<HTMLElement>("[data-aurora-mobile-toggle]");
    if (mobileToggle) {
      event.preventDefault();
      const menu = document.getElementById(mobileToggle.getAttribute("aria-controls") || "aurora-mobile-menu");
      const open = menu?.classList.toggle("is-open") ?? false;
      mobileToggle.setAttribute("aria-expanded", String(open));
      return;
    }

    const tabsToggle = target.closest<HTMLElement>("[data-aurora-tabs-toggle]");
    if (tabsToggle) {
      event.preventDefault();
      const list = document.getElementById(tabsToggle.getAttribute("aria-controls") || "aurora-taxonomy-tabs");
      list?.classList.toggle("is-expanded");
      tabsToggle.classList.toggle("is-expanded");
      return;
    }

    const backBtn = target.closest<HTMLElement>("[data-aurora-history-back]");
    if (backBtn) {
      event.preventDefault();
      if (window.history.length > 1) window.history.back();
      else window.location.href = "/";
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      fab?.classList.remove("is-open");
      document.querySelectorAll(".aurora-mobile-menu.is-open").forEach((m) => m.classList.remove("is-open"));
    }
  });

  // Hide search triggers visually if SearchWidget plugin is absent (graceful fallback remains /search).
  document.querySelectorAll<HTMLElement>("[data-aurora-require-search]").forEach((el) => {
    if (!isSearchWidgetAvailable()) el.hidden = true;
  });
}