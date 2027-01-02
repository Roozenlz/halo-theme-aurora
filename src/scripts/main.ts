import "@fontsource/rubik/latin-400.css";
import "@fontsource/rubik/latin-500.css";
import "@fontsource/rubik/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "../styles/tailwind.css";
import "../styles/tokens.css";
import "../styles/animations.css";
import "../styles/content-theme.css";
import "../styles/main.css";
import "../styles/components.css";
import "../styles/dia.css";

import { initThemeMode, type ThemeModePreference } from "./theme-mode";
import { initNavigation } from "./navigation";
import { initTableOfContents } from "./toc";
import { initComments } from "./comments";
import { initLightbox } from "./lightbox";
import { initCopyProtection } from "./copy-protection";
import { initDia } from "./dia";

declare global {
  interface Window {
    auroraConfig?: {
      themeMode?: string;
      gradient?: string[];
      copyProtection?: boolean;
      copyLicense?: string;
      copyToast?: string;
      enableLightbox?: boolean;
    };
  }
}

export function shuffleIndices(length: number, rng: () => number = Math.random): number[] {
  const indices = Array.from({ length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

function initFooterRandomLinks(): void {
  const container = document.querySelector<HTMLElement>("[data-aurora-footer-links]");
  if (!container) return;
  const items = Array.from(container.querySelectorAll<HTMLElement>("[data-aurora-footer-link-item]"));
  if (items.length === 0) return;

  const limit = 5;
  const refreshBtn = container.querySelector<HTMLButtonElement>("[data-aurora-footer-links-refresh]");
  const refreshIcon = refreshBtn?.querySelector<HTMLElement>("[class*='icon-']");

  const shuffle = () => {
    const indices = shuffleIndices(items.length);
    const visible = new Set(indices.slice(0, limit));
    items.forEach((el, idx) => {
      el.hidden = !visible.has(idx);
    });
  };

  shuffle();
  refreshBtn?.addEventListener("click", () => {
    refreshIcon?.classList.add("animate-spin");
    window.setTimeout(() => {
      shuffle();
      refreshIcon?.classList.remove("animate-spin");
    }, 350);
  });
}

export function bootAurora(): void {
  const rawMode = window.auroraConfig?.themeMode;
  const defaultMode: ThemeModePreference =
    rawMode === "dark" || rawMode === "light" || rawMode === "auto" ? rawMode : "auto";
  initThemeMode(defaultMode);
  initNavigation();
  initTableOfContents();
  initComments();
  initLightbox();
  initCopyProtection();
  initFooterRandomLinks();
  initDia();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAurora, { once: true });
} else {
  bootAurora();
}