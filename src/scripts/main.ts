import "@fontsource/rubik/latin-400.css";
import "@fontsource/rubik/latin-500.css";
import "@fontsource/rubik/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "../styles/tailwind.css";
import "../styles/content-theme.css";
import "../styles/main.css";

import { initThemeMode, type ThemeModePreference } from "./theme-mode";
import { initNavigation } from "./navigation";
import { initTableOfContents } from "./toc";
import { initComments } from "./comments";

declare global {
  interface Window {
    auroraConfig?: {
      themeMode?: string;
    };
  }
}

export function bootAurora(): void {
  const rawMode = window.auroraConfig?.themeMode;
  const defaultMode: ThemeModePreference =
    rawMode === "dark" || rawMode === "light" || rawMode === "auto" ? rawMode : "auto";
  initThemeMode(defaultMode);
  initNavigation();
  initTableOfContents();
  initComments();

  const bot = document.querySelector<HTMLElement>("[data-aurora-bot]");
  bot?.addEventListener("click", () => bot.classList.toggle("is-tapped"));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAurora, { once: true });
} else {
  bootAurora();
}