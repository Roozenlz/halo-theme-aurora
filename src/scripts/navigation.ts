declare global {
  interface Window {
    SearchWidget?: {
      open?: () => void;
    };
  }
}

export function isSearchWidgetAvailable(): boolean {
  return typeof window.SearchWidget?.open === "function";
}

function openSearch(fallbackUrl?: string): void {
  if (isSearchWidgetAvailable() && window.SearchWidget?.open) {
    window.SearchWidget.open();
    return;
  }
  if (fallbackUrl) {
    window.location.href = fallbackUrl;
  }
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => el.offsetParent !== null || el === document.activeElement);
}

export function initNavigation(): void {
  const topbar = document.querySelector<HTMLElement>(".aurora-topbar");
  const progressBar = document.querySelector<HTMLElement>("[data-aurora-scroll-progress]");
  const progressBall = document.querySelector<HTMLElement>("[data-aurora-progress-ball]");
  const progressBallValue = document.querySelector<HTMLElement>("[data-aurora-progress-ball-value]");
  const leftControl = document.querySelector<HTMLElement>(".left-control");
  const fab = document.querySelector<HTMLElement>("[data-aurora-fab]");
  const percentEl = document.querySelector<HTMLElement>("[data-aurora-scroll-percent]");
  const drawer = document.getElementById("aurora-mobile-menu");
  const backdrop = document.querySelector<HTMLElement>("[data-aurora-mobile-backdrop]");
  const mobileToggle = document.querySelector<HTMLElement>("[data-aurora-mobile-toggle]");
  let drawerReturnFocus: HTMLElement | null = null;
  let scrollingTimer: number | null = null;

  const setDrawerOpen = (open: boolean) => {
    if (!drawer) return;
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));

    if (backdrop) {
      if (open) {
        backdrop.classList.remove("is-closing");
        backdrop.classList.add("is-open");
      } else if (backdrop.classList.contains("is-open")) {
        backdrop.classList.remove("is-open");
        backdrop.classList.add("is-closing");
        window.setTimeout(() => backdrop.classList.remove("is-closing"), 520);
      }
      backdrop.setAttribute("aria-hidden", String(!open));
    }

    mobileToggle?.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";

    if (open) {
      drawerReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : mobileToggle;
      window.setTimeout(() => {
        const items = getFocusable(drawer);
        items[0]?.focus({ preventScroll: true });
      }, 120);
    } else if (drawerReturnFocus && document.contains(drawerReturnFocus)) {
      drawerReturnFocus.focus({ preventScroll: true });
      drawerReturnFocus = null;
    }
  };

  const updateScrollProgress = () => {
    const doc = document.documentElement;
    const scrollable = Math.max(doc.scrollHeight - window.innerHeight, 1);
    const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
    const pct = Math.round(ratio * 100);
    const hasScroll = window.scrollY > 48;

    if (percentEl) percentEl.textContent = `${pct}%`;
    if (progressBallValue) progressBallValue.textContent = `${pct}`;
    if (progressBar) progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;

    topbar?.classList.toggle("is-scrolled", hasScroll);
    topbar?.classList.toggle("header-active", hasScroll);

    if (progressBall) {
      progressBall.classList.toggle("activated-ball", pct > 0);
      progressBall.classList.toggle("reset-ball", pct === 0);
    }
    leftControl?.classList.toggle("moved-right", pct > 0);

    fab?.classList.toggle("is-visible", window.scrollY > 220);
    if (fab && window.scrollY > 20) {
      fab.classList.add("Ob-Navigator--scrolling");
      if (scrollingTimer) window.clearTimeout(scrollingTimer);
      scrollingTimer = window.setTimeout(() => {
        fab.classList.remove("Ob-Navigator--scrolling");
      }, 700);
    }
  };

  window.addEventListener("scroll", updateScrollProgress, { passive: true });
  window.addEventListener("resize", updateScrollProgress, { passive: true });
  updateScrollProgress();

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const searchBtn = target.closest<HTMLElement>("[data-aurora-search]");
    if (searchBtn) {
      event.preventDefault();
      fab?.classList.remove("is-open", "Ob-Navigator--open");
      openSearch(searchBtn.dataset.searchFallback || "/");
      return;
    }

    const topBtn = target.closest<HTMLElement>("[data-aurora-back-top]");
    if (topBtn) {
      event.preventDefault();
      fab?.classList.remove("is-open", "Ob-Navigator--open");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const fabToggle = target.closest<HTMLElement>("[data-aurora-fab-toggle]");
    if (fabToggle) {
      event.preventDefault();
      const open = fab?.classList.toggle("is-open") ?? false;
      fab?.classList.toggle("Ob-Navigator--open", open);
      fabToggle.setAttribute("aria-expanded", String(open));
      return;
    }

    const mobileBtn = target.closest<HTMLElement>("[data-aurora-mobile-toggle]");
    if (mobileBtn) {
      event.preventDefault();
      const open = !(drawer?.classList.contains("is-open") ?? false);
      setDrawerOpen(open);
      return;
    }

    if (target.closest("[data-aurora-mobile-backdrop]")) {
      event.preventDefault();
      setDrawerOpen(false);
      return;
    }

    // Clicking a navigation link inside mobile drawer closes it naturally.
    if (target.closest("#aurora-mobile-menu a")) {
      setDrawerOpen(false);
    }

    const tabsToggle = target.closest<HTMLElement>("[data-aurora-tabs-toggle]");
    if (tabsToggle) {
      event.preventDefault();
      const bar =
        tabsToggle.closest<HTMLElement>(".aurora-taxonomy-bar") ||
        document.getElementById(tabsToggle.getAttribute("aria-controls") || "");
      const expanded = bar?.classList.toggle("is-expanded") ?? false;
      bar?.querySelector(".tab")?.classList.toggle("expanded-tab", expanded);
      tabsToggle.classList.toggle("is-expanded", expanded);
      tabsToggle.classList.toggle("expanded", expanded);
      tabsToggle.setAttribute("aria-expanded", String(expanded));
      return;
    }

    const tagsMore = target.closest<HTMLElement>("[data-aurora-sidebar-tags-more]");
    if (tagsMore) {
      event.preventDefault();
      const box = tagsMore.parentElement?.querySelector<HTMLElement>("[data-aurora-sidebar-tags]");
      const expanded = box?.classList.toggle("is-expanded") ?? false;
      tagsMore.setAttribute("aria-expanded", String(expanded));
      const textEl = tagsMore.querySelector<HTMLElement>(".more-btn__text");
      const label = expanded ? tagsMore.dataset.labelLess : tagsMore.dataset.labelMore;
      if (label) {
        if (textEl) textEl.textContent = label;
        else tagsMore.textContent = label;
      }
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
    // Ctrl/Cmd + K opens Halo search widget (upstream SearchModal shortcut convention)
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      if (isSearchWidgetAvailable()) {
        event.preventDefault();
        openSearch();
      }
      return;
    }

    if (event.key === "Escape") {
      fab?.classList.remove("is-open", "Ob-Navigator--open");
      if (drawer?.classList.contains("is-open")) {
        setDrawerOpen(false);
      }
    }

    if (event.key === "Tab" && drawer?.classList.contains("is-open")) {
      const items = getFocusable(drawer);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}