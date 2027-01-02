export type ThemeModePreference = "light" | "dark" | "auto";
export type EffectiveMode = "light" | "dark";

const STORAGE_KEY = "aurora-theme-mode";
const LEGACY_KEY = "data-theme";

export function normalizeThemeMode(value: unknown, fallback: ThemeModePreference = "auto"): ThemeModePreference {
  return value === "light" || value === "dark" || value === "auto" ? value : fallback;
}

export function resolveEffectiveMode(preference: ThemeModePreference, prefersDark: boolean): EffectiveMode {
  if (preference === "auto") return prefersDark ? "dark" : "light";
  return preference;
}

export function readStoredMode(defaultMode: ThemeModePreference): ThemeModePreference {
  try {
    return normalizeThemeMode(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY), defaultMode);
  } catch {
    return defaultMode;
  }
}

export function persistMode(mode: ThemeModePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/** Keep data-theme and Halo official color-scheme markers in sync on <html>, <body>, and comment widgets. */
export function applyThemeMode(preference: ThemeModePreference, prefersDark: boolean): EffectiveMode {
  const effective = resolveEffectiveMode(preference, prefersDark);
  const targets: Element[] = [document.documentElement];
  if (document.body) targets.push(document.body);

  for (const target of targets) {
    target.setAttribute("data-theme", effective);
    target.setAttribute("data-color-scheme", preference);
    target.classList.toggle("color-scheme-auto", preference === "auto");
    target.classList.toggle("color-scheme-dark", preference !== "auto" && effective === "dark");
    target.classList.toggle("color-scheme-light", preference !== "auto" && effective === "light");
  }

  // Sync Halo official comment-widget color-scheme attributes on dynamic toggle
  document.querySelectorAll("comment-widget, halo-comment").forEach((widget) => {
    widget.setAttribute("color-scheme", effective);
    widget.setAttribute("data-color-scheme", effective);
  });

  window.dispatchEvent(
    new CustomEvent("aurora:theme-changed", { detail: { mode: preference, effectiveMode: effective } }),
  );
  return effective;
}

export function initThemeMode(defaultMode: ThemeModePreference): () => void {
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  let preference = readStoredMode(defaultMode);
  applyThemeMode(preference, Boolean(media?.matches));

  const onMediaChange = () => {
    if (preference === "auto") applyThemeMode(preference, Boolean(media?.matches));
  };
  media?.addEventListener?.("change", onMediaChange);

  const onClick = (event: MouseEvent) => {
    const target =
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-aurora-theme-toggle]") : null;
    if (!target) return;
    event.preventDefault();
    const currentEffective = resolveEffectiveMode(preference, Boolean(media?.matches));
    preference = currentEffective === "dark" ? "light" : "dark";
    persistMode(preference);
    applyThemeMode(preference, Boolean(media?.matches));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const target =
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-aurora-theme-toggle]") : null;
    if (!target || target.tagName === "BUTTON") return;
    event.preventDefault();
    target.click();
  };

  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKeyDown);

  return () => {
    media?.removeEventListener?.("change", onMediaChange);
    document.removeEventListener("click", onClick);
    document.removeEventListener("keydown", onKeyDown);
  };
}